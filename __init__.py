"""肥猫工作台 · ComfyUI 实时系统监控插件。

提供一个轻量接口 /feimao/system_stats，供前端监控区轮询 CPU / 内存 / GPU / 显存。
不依赖工作台服务，ComfyUI 独立运行也能显示。
"""

from __future__ import annotations

import asyncio
import gc
import subprocess
import time

import psutil
from aiohttp import web
from server import PromptServer

# 短时阻塞采样，interval=None 在异步服务线程里可能恒为 0
try:
    psutil.cpu_percent(interval=0.1)
except Exception:
    pass

_GPU_TTL = 1.0
_gpu_cache: dict = {"at": 0.0, "data": None}


def _num(value, default: float = 0.0) -> float:
    try:
        return float(str(value).strip())
    except (TypeError, ValueError):
        return default


def _gpu_snapshot(force: bool = False) -> dict:
    now = time.monotonic()
    cached = _gpu_cache.get("data")
    if not force and cached is not None and now - _gpu_cache["at"] < _GPU_TTL:
        return cached

    data = {
        "ok": False,
        "name": "",
        "percent": 0.0,
        "vram_used_gb": 0.0,
        "vram_total_gb": 0.0,
        "temp": 0,
    }
    try:
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        result = subprocess.run(
            [
                "nvidia-smi",
                "--query-gpu=name,memory.used,memory.total,utilization.gpu,temperature.gpu",
                "--format=csv,noheader,nounits",
            ],
            capture_output=True,
            text=True,
            timeout=3,
            creationflags=flags,
        )
        lines = [line for line in (result.stdout or "").splitlines() if line.strip()]
        if result.returncode == 0 and lines:
            parts = [part.strip() for part in lines[0].split(",")]
            if len(parts) >= 4:
                data.update(
                    {
                        "ok": True,
                        "name": parts[0],
                        "vram_used_gb": round(_num(parts[1]) / 1024, 1),
                        "vram_total_gb": round(_num(parts[2]) / 1024, 1),
                        "percent": round(_num(parts[3]), 1),
                        "temp": int(_num(parts[4])) if len(parts) > 4 else 0,
                    }
                )
    except (OSError, subprocess.SubprocessError, ValueError):
        pass

    _gpu_cache["at"] = now
    _gpu_cache["data"] = data
    return data


def _snapshot(force_gpu: bool = False) -> dict:
    try:
        cpu_percent = round(psutil.cpu_percent(interval=0.15), 1)
    except Exception:
        cpu_percent = 0.0
    try:
        vm = psutil.virtual_memory()
        mem_percent = round(vm.percent, 1)
        mem_used = round(vm.used / (1024 ** 3), 1)
        mem_total = round(vm.total / (1024 ** 3), 1)
    except Exception:
        mem_percent, mem_used, mem_total = 0.0, 0.0, 0.0
    try:
        freq = psutil.cpu_freq()
        cpu_freq = round(freq.current / 1000, 1) if freq and freq.current else 0.0
    except Exception:
        cpu_freq = 0.0
    try:
        cores = psutil.cpu_count(logical=True) or 0
    except Exception:
        cores = 0

    return {
        "cpu": {"percent": cpu_percent, "cores": cores, "freq": cpu_freq},
        "mem": {"percent": mem_percent, "used_gb": mem_used, "total_gb": mem_total},
        "gpu": _gpu_snapshot(force=force_gpu),
        "ts": int(time.time()),
    }


@PromptServer.instance.routes.get("/feimao/system_stats")
async def feimao_system_stats(request):
    return web.json_response(_snapshot())


_FREE_BUSY = False


@PromptServer.instance.routes.post("/feimao/system_free")
async def feimao_system_free(request):
    """卸载模型 / 释放内存或显存，语义与工作台 /api/system/free 一致。"""
    global _FREE_BUSY
    if _FREE_BUSY:
        return web.json_response({"error": "正在清理中，请稍候"}, status=409)
    try:
        body = await request.json()
    except Exception:
        body = {}
    mode = str(body.get("mode") or "all")
    if mode not in {"vram", "ram", "all"}:
        return web.json_response({"error": "清理方式无效"}, status=400)

    _FREE_BUSY = True
    try:
        before = await asyncio.to_thread(_snapshot, force_gpu=True)
        prompt_queue = getattr(PromptServer.instance, "prompt_queue", None)
        busy = False
        if prompt_queue is not None:
            try:
                running, queued = prompt_queue.get_current_queue_volatile()
                busy = bool(running or queued)
            except Exception:
                busy = False
            # 与 ComfyUI 原生 /free 完全等价；free_memory 仅内存模式开启
            prompt_queue.set_flag("unload_models", True)
            if mode in {"ram", "all"}:
                prompt_queue.set_flag("free_memory", True)
        if mode in {"ram", "all"}:
            await asyncio.to_thread(gc.collect)

        # 等待队列线程消费 flag，轮询真实占用直到稳定
        after = before
        deadline = time.monotonic() + 8
        while time.monotonic() < deadline:
            await asyncio.sleep(0.4)
            after = await asyncio.to_thread(_snapshot, force_gpu=True)
            if mode in {"ram", "all"}:
                settled = after["mem"]["used_gb"] <= before["mem"]["used_gb"] + 0.3
            else:
                settled = after["gpu"]["vram_used_gb"] <= before["gpu"]["vram_used_gb"] + 0.3
            if settled:
                break

        if mode in {"ram", "all"}:
            freed = round(max(0.0, before["mem"]["used_gb"] - after["mem"]["used_gb"]), 1)
            label = "内存"
        else:
            freed = round(max(0.0, before["gpu"]["vram_used_gb"] - after["gpu"]["vram_used_gb"]), 1)
            label = "显存"

        if busy:
            message = "已提交清理，当前任务结束后生效"
        elif freed >= 0.1:
            message = f"{label}已释放 {freed} GB"
        else:
            message = "清理完成，当前占用变化不大"

        return web.json_response({
            "ok": True,
            "mode": mode,
            "message": message,
            "freed_gb": freed,
            "label": label,
            "busy": busy,
            "before": before,
            "after": after,
        })
    finally:
        _FREE_BUSY = False


WEB_DIRECTORY = "./web"
__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS", "WEB_DIRECTORY"]
NODE_CLASS_MAPPINGS = {}
NODE_DISPLAY_NAME_MAPPINGS = {}
