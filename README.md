# 句栖花店

本地运行的扁平插画花店小游戏。倾听客人，用个人书摘与花回应，打烊后记录今日问题。

## 运行
安装 Python 3，在项目目录运行：

```sh
python3 serve_game.py --port 5173
```

浏览器打开 http://127.0.0.1:5173 。微信读书需要联网，并在游戏内填写官方 API Key。Key 仅保存在服务内存，停止服务后清除。浏览器缓存和存档按访问地址保存，不包含在源码包中。

## Mac App
最新交付为 0.1。原生外壳源码在 `native/main.swift`，依赖系统 Python 3，监听本机 5193 端口。编译示例：

```sh
swiftc native/main.swift -o Qixi -framework Cocoa -framework WebKit
```

需将可执行文件放入 App 的 Contents/MacOS/Qixi，网页源码放入 Contents/Resources/game，再配置 Info.plist 与图标并签名。可选 Electron 外壳通过 npm install、npm run desktop 运行。

## 上传 GitHub
将本文件夹内的文件（包括 .gitignore）上传到仓库根目录。Mac App ZIP 适合放在 GitHub Releases 中。GitHub Pages 不能运行 Python 服务，微信读书连接需本地运行。

## 当前行为
包含落地邮筒、陶粉沙发、包花丝带与宋体旧纸赠句卡、通透对话框和打烊问题。微信读书单本划线接口仍可能返回 HTTP 499；遇到单本书 HTTP 499 时继续同步其他书籍，并保留失败书籍的旧缓存。
