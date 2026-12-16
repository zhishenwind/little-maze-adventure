# 2026-12-16 验证

为小红书第四格增加朋友昵称、动物或照片及自愿本机记忆。用终点会合表达一起玩，不含联网或双人操控。

- npm run check 通过，含 16 项算法与缓存测试。npm run check:full 完成构建和规格检查，Playwright 无法启动系统 Chrome，未运行浏览器断言。
- 创服 audit_artifact.mjs 检查 dist-minitool 三个文件和 ZIP 大小，均无警告。
- 临时 jsdom 脚本读取实际 ZIP，smoke.mjs 在正常、版本未知、无 SDK、坏档、空档、超时及写失败时验证移动、提示、通关和偏好保存。friends.mjs 模拟双角色昵称、换小猫、主动保存、重开恢复、通关会合、双头像数据回显、清除、重开及坏档保护。全部通过。
- 未验证真实触屏布局、照片解码、真机 SDK 加密缓存和清除。发布前按 docs/MINITOOL.md 复测。
