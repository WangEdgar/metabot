# GitHub PAT推送说明

## 步骤1：生成Personal Access Token
1. 访问 https://github.com/settings/tokens
2. 点击 "Generate new token (classic)"
3. 填写描述：`MetaBot推送 $(date)`
4. **只勾选 `repo` 权限**
5. 点击 "Generate token"
6. **立即复制token**（页面关闭后无法查看）

## 步骤2：推送提交
运行以下命令（替换 `<YOUR_TOKEN>` 为你的token）：

```bash
# 临时切换到HTTPS URL
git remote set-url origin https://github.com/xvirobotics/metabot.git

# 使用PAT推送
git push https://xvirobotics:<YOUR_TOKEN>@github.com/xvirobotics/metabot.git main

# 恢复SSH URL（可选）
git remote set-url origin git@github.com:xvirobotics/metabot.git
```

## 或者运行推送脚本
创建一个文件 `push-with-pat.ps1`：

```powershell
$token = Read-Host "请输入GitHub PAT (输入后按回车)" -AsSecureString
$BSTR = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($token)
$plainToken = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($BSTR)
[System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($BSTR)

if ($plainToken) {
    Write-Host "推送中..."
    git push "https://xvirobotics:$plainToken@github.com/xvirobotics/metabot.git" main
} else {
    Write-Host "未提供token，推送取消"
}
```

## 待推送的提交
```
f1de4f7 - chore: update .gitignore with local config and test file patterns
3699cb8 - feat: add metaskill for agent team creation fix: TypeScript errors and code formatting
```

## 安全提示
- 推送完成后，建议撤销或重新生成token
- 不要在代码或日志中保存token
- 使用后立即清除token
