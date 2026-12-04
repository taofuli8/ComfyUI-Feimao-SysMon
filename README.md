> **推荐关注我的 B 站主页**，更多 ComfyUI 工作流教程与插件更新都在这里：**B站：肥猫AIGC：https://space.bilibili.com/280681975**

# ComfyUI-Feimao-SysMon

肥猫工作台出品的 **ComfyUI 实时系统监控插件**：在 ComfyUI 顶栏常驻显示 CPU、内存、GPU、显存四项占用，点开还有一个环形仪表盘面板，并能一键卸载模型、释放内存 / 显存。

纯 UI + API 插件，**不注册任何绘图节点**，不影响工作流；ComfyUI 独立运行也能用，不依赖任何外部工作台服务。

## 效果截图

顶栏常驻四项指标，点击展开详情面板（红框为工作流节点，非本插件内容）：

![顶栏实时指标](docs/screenshot-overview.png)

展开后的系统资源面板：环形仪表盘、GPU 型号、温度、卸载按钮：

![展开的系统资源面板](docs/screenshot-panel.png)

面板特写：

![面板特写](docs/screenshot.png)

## 功能特性

- **顶栏实时卡片**：CPU / 内存 / GPU / 显存百分比 + 迷你进度条，每 2 秒刷新一次，颜色随占用升高由黄转红。
- **环形仪表盘面板**：点击顶栏卡片展开，显示
  - CPU：占用率、核心数、当前频率
  - 内存：占用率、已用 / 总量（GB）
  - GPU：占用率、显卡型号、核心温度
  - 显存：占用率、已用 / 总量（GB）
  - 底部显示 GPU 温度与最后更新时间
- **一键清理**：
  - `卸载内存`：卸载模型 + 执行 `gc.collect()`，释放系统内存
  - `卸载显存`：卸载已加载模型，释放 CUDA 显存
  - 顶栏扫把按钮：内存 + 显存一起清
  - 清理过程有加载动画与结果提示（释放了多少 GB）；任务运行中会提示"当前任务结束后生效"
- **两种显示模式**：完整模式为四指标 + 环形面板；极简模式为双行胶囊条（显存、内存均显示 `已用/总量G` + 金色「全部卸」按钮）。在展开面板顶部的「极简 / 完整」分段按钮切换；极简条右侧 ⋮ 只用于打开/收起面板，不再改变显示模式；选择会被记住。
- **界面统一**：自动隐藏 ComfyUI 新版前端自带的「释放显存 / 释放内存」按钮。如果同时还装着 Crystools，会藏起它的旧徽章，避免两处数字对不上。本插件不依赖 Crystools。
- **深色主题适配**。新版前端挂到顶栏的 `legacy-topbar-container`（这个槽不归 Vue 重绘，刷新不会被清掉）；旧版前端挂到侧栏菜单顶部。顶栏还没渲染出来时，先固定在右上角，槽位出现后再挪回去。焦点模式或切换页面把顶栏拆掉后，会自动重新挂上。

## 安装

1. 进入你的 ComfyUI 的 `custom_nodes` 目录，克隆本仓库：

   ```bash
   cd <你的 ComfyUI>/custom_nodes
   git clone https://github.com/taofuli8/ComfyUI-Feimao-SysMon.git
   ```

2. 安装依赖（请用 **ComfyUI 自身的 Python**，`aiohttp` 已随 ComfyUI 安装，无需单独装）：

   ```bash
   <ComfyUI 的 python> -m pip install psutil
   ```

   ComfyUI Desktop 的 Python 一般位于：
   `C:\Users\<用户名>\AppData\Local\Comfy-Desktop\ComfyUI-Installs\ComfyUI\.venv\Scripts\python.exe`

3. 重启 ComfyUI，顶栏即可看到监控卡片。

> 也可以直接下载 ZIP 解压到 `custom_nodes/ComfyUI-Feimao-SysMon`，效果相同。

## 使用

- 点击顶栏四项指标区域 → 展开 / 收起资源面板
- 面板顶部点「极简 / 完整」→ 切换双行极简监控条或完整资源面板；极简条右侧 ⋮ → 打开/收起面板（不改变当前模式）
- 点击顶栏扫把按钮 → 一键清理内存 + 显存；极简模式下点「全部卸」同样是内存 + 显存一起清
- 面板内两个按钮 → 分别清理内存、显存

清理使用 ComfyUI 原生的 `unload_models` / `free_memory` 队列标志，**不会删除已保存的作品或模型文件**；如果队列正在跑图，清理会在当前任务结束后生效。

## 接口说明（供二次开发）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/feimao/system_stats` | 返回 CPU / 内存 / GPU / 显存快照，GPU 数据 1 秒缓存 |
| POST | `/feimao/system_free` | 请求体 `{"mode": "ram" ｜ "vram" ｜ "all"}`，返回清理前后对比与释放量 |

GPU 数据通过 `nvidia-smi` 查询，需要 NVIDIA 驱动；没有独立显卡时 CPU / 内存照常显示，GPU / 显存显示"未检测到"，不影响其他功能。

## 依赖与兼容

- Python：`psutil`、`aiohttp`（ComfyUI 自带）
- 前端：ComfyUI 0.47 / Frontend 1.59 的新顶栏，以及更早的 `.comfy-menu` 侧栏。不需要安装 Crystools
- GPU：`nvidia-smi`（NVIDIA 驱动自带，可选）

## 许可

MIT License · 作者：肥猫（taofuli8）
