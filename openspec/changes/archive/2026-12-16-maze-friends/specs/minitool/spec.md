## REMOVED Requirements

### Requirement: 临时主角
**Reason**: 扩展为双角色。
**Migration**: 未主动保存时保持临时使用。

## ADDED Requirements

### Requirement: 主角和朋友
小工具 SHALL 允许家长为两人分别设置昵称和可选图片，朋友可使用内置动物，支持主动保存和清除本机资料。

#### Scenario: 不提供照片
- **WHEN** 选择我来玩并为小熊起名
- **THEN** 任务、终点和通关展示该朋友，仍可触屏续拖且不能穿墙

#### Scenario: 本机记忆
- **WHEN** 容器支持缓存且家长保存后重开
- **THEN** 恢复两人配置，清除后再打开不恢复，不影响星星和音效

#### Scenario: 临时使用
- **WHEN** 家长未选择保存或存储不可用
- **THEN** 仍可设置和游戏，不自动写入个人信息
