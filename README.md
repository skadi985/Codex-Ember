# 余焰 · Codex Ember

一条会栖息在输入框边缘的点阵黑龙。它会张望、踱步、睡觉。点击它，黑龙会起飞、喷火，再从窗口上方飞回来。

**[下载 Windows x64 便携版](https://github.com/skadi985/Codex-Ember/releases/latest/download/Codex-Ember-win-x64.zip)** · [版本记录和 SHA-256](https://github.com/skadi985/Codex-Ember/releases/latest)

![黑龙展翼喷火，火焰沿输入框扩散](docs/fire.webp)

## 运行

1. 下载上面的 ZIP，完整解压到可写目录。保留同级的 `scene` 文件夹。GitHub 的 **Code → Download ZIP** 只含源码。
2. 打开 Windows 版 Codex，然后双击 `Ember.exe`。首次启动需要几秒钟解包运行库。右上方会出现三个开关。若先启动余焰，它会等待 Codex 窗口。
3. 想自动跟随，可按 Win + R 输入 `shell:startup`，把 **Ember.exe 的快捷方式** 放进打开的文件夹。移除快捷方式即可取消。程序不会自行添加启动项。

适用于 Windows 10 1809 及更新版本的 x64 系统，实际测试使用的是安装包名称为 `OpenAI.Codex` 的桌面客户端。需要 [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)，已包含 .NET 桌面运行库。建议启用硬件加速。下载的程序没有代码签名，你可以核对版本页的校验值或从源码构建。

## 控制

![点击特效、互动壁纸、边缘雾光](docs/switches.png)

| 开关 | 作用 |
| --- | --- |
| 点击特效 | 标准箭头左键触发像素涟漪，火星向外飞散，附近粒子受力后回弹。文本、链接手形等指针跳过。 |
| 互动壁纸 | 显示黑龙、输入框热光和点阵。关闭后仍可单独使用点击涟漪。 |
| 边缘雾光 | 仅控制喷火时窗口四周的雾光，保留粒子变色和喷火。 |

右击任一开关可以暂停、恢复、触发起飞、调整聊天时的亮度或退出。没有托盘图标。没有找到开关时，双击同目录的 `Stop.cmd` 也能退出。完全退出后可删除解压目录。程序在解压目录中保存开关、运行状态和 WebView2 缓存。

![同一倍率的深色站姿与浅色伏睡](docs/palette.png)

## 工作方式和限制

这是独立的非官方透明图层，不修改 Codex 文件。鼠标点击仍传给下方界面。使用 Windows UI Automation 读取控件类别和矩形区域，使用标题栏的一小段像素判断主题。仅在 Codex 位于前台时处理鼠标交互。程序不读取输入内容，不保存截图或鼠标轨迹。动画素材在本地加载，无需 API 密钥或付费生成。

最小化后暂停，恢复时沿用原配色，等窗口稳定再判断明暗。切换到其他应用时，可见区域继续播放。关闭 Codex 窗口后，余焰释放渲染层并等待下次启动。右键退出将同时结束等待。

- 刚启动时没有显示，请确认运行的是 Windows 桌面客户端，检查同目录的 `运行状态.txt`，以及 `scene/cinema.html` 是否存在。
- 对话中的文字区域会减弱壁纸亮度。输入框暂时无法识别时，黑龙停在窗口底边。界面更新、不同发行渠道、主题色和缩放可能影响识别。
- 深色模式按需加载浅色阴影。静立和睡眠分别以 30 和 24 FPS 为目标，点击、鼠标移动和主要动作使用最高 60 FPS。实际帧率取决于设备。无 WebGL 2 时使用简化的 Canvas 效果。
- 不要同时运行多个不同版本。升级前先退出，解压到新目录。需要保留偏好时复制 `余焰设置.txt`，使用登录启动的用户需更新快捷方式。

## 开发

需要 Windows x64、.NET 10 SDK、Python 3.10+。使用 Python 标准库组装画面，NuGet 恢复 WebView2 SDK。仓库已包含预渲染图集和粒子数据。

```powershell
python build.py portable/scene
dotnet publish src/Ember.csproj -c Release -o portable
dotnet run -c Release --project tests/Verify.csproj
```

运行渲染测试还需要 Node.js、Edge 与 Playwright。测试使用本地拦截的页面请求和模拟输入框，不需要操作自己的对话窗口。

```powershell
npm install --no-save --package-lock=false playwright
node tests/render.cjs portable/scene
```

`src/` 包含窗口跟随、主题检测、开关和 WebView2 宿主。`scene/` 包含随机行为、渲染器、着色器和点击物理。`assets/` 是所需的运行素材。用 `python package.py` 对已构建的便携版打包。见 [性能对照](docs/performance.md)。

源码按 [MIT](LICENSE) 许可发布。动画素材、预览和依赖的使用说明见 [NOTICE](NOTICE.md)。本项目与 OpenAI 和 Microsoft 无隶属关系。

## English

An unofficial interactive dragon wallpaper for the Windows x64 Codex desktop app. [Download the portable ZIP](https://github.com/skadi985/Codex-Ember/releases/latest/download/Codex-Ember-win-x64.zip), extract everything, and launch **Ember.exe** with Codex open. Keep the scene folder beside the executable. The three title-bar switches control click ripples, wallpaper and edge glow. Right-click any switch for pause, takeoff and exit. No tray icon. Run **Stop.cmd** to stop the app independently. Requires Edge WebView2. No changes to the Codex installation.
