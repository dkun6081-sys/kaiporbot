# Kaipor Bot 官方下载站部署说明

目标域名：`botzmb.dakunai.com.cn`

这是一份静态下载站，不承载 KaiporBot 服务端，也不读取旧预览站点的数据。正式切换前必须先备份旧站点的源码、配置、数据库和上传目录，并保留原反向代理配置，确保可以回滚。

## 文件结构

- `index.html`：官网首页和下载入口
- `assets/`：Kaipor Bot 图标与标识
- `downloads/`：正式发布的安装包
- `RELEASE-MANIFEST.json`：版本、文件名和 SHA-256 登记
- `deploy/nginx.botzmb.conf.example`：Nginx 示例配置

## 发布前门槛

1. 重新核验 Apple Developer ID 签名和公证状态。
2. 对最终上传文件重新计算 SHA-256，并同步更新 `RELEASE-MANIFEST.json`。
3. 用独立临时域名验收首页、下载响应、文件名、Content-Type 和断点续传。
4. 备份当前 Botzmb 预览站点，记录备份校验值。
5. 只在验收通过后切换 `botzmb.dakunai.com.cn`。

## Nginx 部署要点

- 网站根目录只指向本目录，不运行 Node 服务。
- 开启 HTTPS；HTTP 只做 301 跳转。
- 安装包响应使用 `application/octet-stream`，开启 `Content-Length` 和 Range。
- 不把服务器密钥、旧预览数据库或 KaiporBot 运行数据放到网站根目录。
- 旧站点先移到独立备份目录，保留回滚配置，不直接删除。
