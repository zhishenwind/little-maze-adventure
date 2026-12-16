## Why

小红书从本地 ZIP 加载游戏。现有网页依赖模块入口、浏览器离线缓存、全屏及固定家庭照片，不能直接作为公开小工具。

## What Changes

新增独立构建、可选本机头像和昵称、触屏首屏、容器存储和安全区适配。保留网页及 Pages 的原有行为。不接入支付、广告或联网，不部署。

## Capabilities

### New Capabilities
- `minitool` 小红书小工具离线交付及家庭角色。

### Modified Capabilities

无，现有浏览器版本继续独立交付。

## Impact

共用 React 游戏与纯算法，扩展界面适配、打包和测试。仅小工具使用容器 SDK。
