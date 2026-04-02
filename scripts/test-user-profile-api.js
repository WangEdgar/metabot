#!/usr/bin/env node

import fetch from 'node-fetch';
import { testAuthAPI } from './test-auth-api.js';

const API_BASE = 'http://localhost:9100';

async function testUserProfileAPI() {
  console.log('=== 测试用户个人资料API ===\n');

  let accessToken = '';
  let refreshToken = '';
  let userId = '';

  try {
    // 首先创建一个测试用户
    console.log('1. 创建测试用户...');
    const registerData = {
      email: `profiletest_${Date.now()}@example.com`,
      password: 'password123',
      name: 'Profile Test User'
    };

    const registerResponse = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registerData)
    });

    const registerResult = await registerResponse.json();
    console.log('注册响应状态:', registerResponse.status);

    if (!registerResponse.ok) {
      console.log('注册失败:', registerResult);
      return;
    }

    accessToken = registerResult.data.tokens.access_token;
    refreshToken = registerResult.data.tokens.refresh_token;
    userId = registerResult.data.user.id;
    console.log('注册成功! 用户ID:', userId);

    // 2. 测试获取当前用户信息（验证avatarUrl字段）
    console.log('\n2. 测试获取当前用户信息...');
    const meResponse = await fetch(`${API_BASE}/auth/me`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    const meResult = await meResponse.json();
    console.log('获取用户信息状态:', meResponse.status);
    if (meResponse.ok) {
      const user = meResult.data;
      console.log('用户信息:');
      console.log('  ID:', user.id);
      console.log('  邮箱:', user.email);
      console.log('  姓名:', user.name);
      console.log('  头像URL:', user.avatarUrl || '(未设置)');
      console.log('  创建时间:', user.createdAt);
      console.log('  更新时间:', user.updatedAt);

      // 验证响应格式
      const hasAvatarUrl = 'avatarUrl' in user;
      console.log('  包含avatarUrl字段:', hasAvatarUrl);
    } else {
      console.log('获取用户信息失败:', meResult);
      return;
    }

    // 3. 测试更新个人资料
    console.log('\n3. 测试更新个人资料...');
    const updateData = {
      name: 'Updated Profile Name',
      email: `updated_${Date.now()}@example.com`
    };

    const updateResponse = await fetch(`${API_BASE}/users/${userId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify(updateData)
    });

    const updateResult = await updateResponse.json();
    console.log('更新个人资料状态:', updateResponse.status);
    if (updateResponse.ok) {
      const updatedUser = updateResult.data;
      console.log('更新成功!');
      console.log('  新姓名:', updatedUser.name);
      console.log('  新邮箱:', updatedUser.email);
      console.log('  更新时间:', updatedUser.updatedAt);

      // 验证更新是否生效
      if (updatedUser.name === updateData.name && updatedUser.email === updateData.email) {
        console.log('  验证: 资料更新正确');
      } else {
        console.log('  验证失败: 资料未正确更新');
      }
    } else {
      console.log('更新个人资料失败:', updateResult);
    }

    // 4. 测试上传头像（模拟base64图片）
    console.log('\n4. 测试上传头像...');
    // 创建一个简单的base64编码的1x1像素透明PNG图片
    const base64Image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

    const avatarResponse = await fetch(`${API_BASE}/users/${userId}/avatar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({ avatar: base64Image })
    });

    const avatarResult = await avatarResponse.json();
    console.log('上传头像状态:', avatarResponse.status);
    if (avatarResponse.ok) {
      const userWithAvatar = avatarResult.data;
      console.log('上传成功!');
      console.log('  头像URL:', userWithAvatar.avatarUrl);

      if (userWithAvatar.avatarUrl && userWithAvatar.avatarUrl.startsWith('/uploads/avatars/')) {
        console.log('  验证: 头像URL格式正确');

        // 测试访问头像文件
        console.log('\n5. 测试访问头像文件...');
        const avatarUrl = `${API_BASE}${userWithAvatar.avatarUrl}`;
        const getAvatarResponse = await fetch(avatarUrl, {
          method: 'GET'
        });

        console.log('获取头像状态:', getAvatarResponse.status);
        if (getAvatarResponse.ok) {
          console.log('  验证: 头像文件可访问');
          const contentType = getAvatarResponse.headers.get('content-type');
          console.log('  内容类型:', contentType);
        } else {
          console.log('  验证失败: 无法访问头像文件');
        }
      } else {
        console.log('  验证失败: 头像URL格式不正确');
      }
    } else {
      console.log('上传头像失败:', avatarResult);
    }

    // 6. 测试修改密码
    console.log('\n6. 测试修改密码...');
    const changePasswordResponse = await fetch(`${API_BASE}/users/${userId}/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        currentPassword: 'password123',
        newPassword: 'newsecurepassword789'
      })
    });

    const changePasswordResult = await changePasswordResponse.json();
    console.log('修改密码状态:', changePasswordResponse.status);
    if (changePasswordResponse.ok) {
      console.log('密码修改成功:', changePasswordResult.data.message);

      // 验证新密码是否有效
      console.log('\n7. 测试使用新密码登录...');
      const loginResponse = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: updateData.email, // 使用更新后的邮箱
          password: 'newsecurepassword789'
        })
      });

      const loginResult = await loginResponse.json();
      console.log('新密码登录状态:', loginResponse.status);
      if (loginResponse.ok) {
        console.log('验证: 新密码登录成功!');
      } else {
        console.log('验证失败: 新密码登录失败');
      }
    } else {
      console.log('修改密码失败:', changePasswordResult);
    }

    // 8. 测试错误情况
    console.log('\n8. 测试错误情况...');

    // 测试更新其他用户的资料（应该返回403）
    console.log('  a) 测试更新其他用户资料...');
    const otherUserResponse = await fetch(`${API_BASE}/users/999`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({ name: 'Should Fail' })
    });
    console.log('    状态码:', otherUserResponse.status, '预期: 403');

    // 测试无效的base64图片
    console.log('  b) 测试无效的base64图片...');
    const invalidAvatarResponse = await fetch(`${API_BASE}/users/${userId}/avatar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({ avatar: 'invalid-base64-data' })
    });
    console.log('    状态码:', invalidAvatarResponse.status, '预期: 400');

    // 测试过大的图片（模拟）
    console.log('  c) 测试过大的图片...');
    // 创建一个过大的base64字符串（超过5MB）
    const largeBase64 = 'data:image/png;base64,' + 'A'.repeat(6 * 1024 * 1024); // 6MB
    const largeAvatarResponse = await fetch(`${API_BASE}/users/${userId}/avatar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({ avatar: largeBase64 })
    });
    console.log('    状态码:', largeAvatarResponse.status, '预期: 400');

    console.log('\n=== 所有测试完成 ===');
    console.log('用户个人资料API功能测试完毕!');

  } catch (error) {
    console.error('测试过程中发生错误:', error.message);
    console.error('请确保MetaBot服务正在运行 (npm run dev)');
    console.error('服务地址:', API_BASE);
  }
}

// 如果直接运行此脚本
if (import.meta.url === `file://${process.argv[1]}`) {
  testUserProfileAPI();
}

export { testUserProfileAPI };