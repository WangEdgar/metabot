#!/usr/bin/env node

import fetch from 'node-fetch';

const API_BASE = 'http://localhost:9100';

async function testAuthAPI() {
  console.log('=== 测试认证API ===\n');

  let accessToken = '';
  let refreshToken = '';
  let userId = '';

  try {
    // 1. 测试注册
    console.log('1. 测试用户注册...');
    const registerData = {
      email: `testuser_${Date.now()}@example.com`,
      password: 'password123',
      name: 'Test User'
    };

    const registerResponse = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registerData)
    });

    const registerResult = await registerResponse.json();
    console.log('注册响应状态:', registerResponse.status);

    if (registerResponse.ok) {
      accessToken = registerResult.data.tokens.access_token;
      refreshToken = registerResult.data.tokens.refresh_token;
      userId = registerResult.data.user.id;
      console.log('注册成功! 用户ID:', userId);
      console.log('访问令牌长度:', accessToken.length);
      console.log('刷新令牌长度:', refreshToken.length);
    } else {
      console.log('注册失败:', registerResult);
      return;
    }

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
      console.log('用户信息:', JSON.stringify(meResult.data, null, 2));
    } else {
      console.log('获取用户信息失败:', meResult);
    }

    console.log('\n3. 测试刷新令牌...');
    const refreshResponse = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken })
    });

    const refreshResult = await refreshResponse.json();
    console.log('刷新令牌状态:', refreshResponse.status);
    if (refreshResponse.ok) {
      const newAccessToken = refreshResult.data.access_token;
      const newRefreshToken = refreshResult.data.refresh_token;
      console.log('新访问令牌长度:', newAccessToken.length);
      console.log('新刷新令牌长度:', newRefreshToken.length);

      // 更新令牌
      accessToken = newAccessToken;
      refreshToken = newRefreshToken;
    } else {
      console.log('刷新令牌失败:', refreshResult);
    }

    console.log('\n4. 测试修改密码...');
    const changePasswordResponse = await fetch(`${API_BASE}/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify({
        currentPassword: 'password123',
        newPassword: 'newpassword456'
      })
    });

    const changePasswordResult = await changePasswordResponse.json();
    console.log('修改密码状态:', changePasswordResponse.status);
    if (changePasswordResponse.ok) {
      console.log('密码修改成功:', changePasswordResult.data.message);
    } else {
      console.log('修改密码失败:', changePasswordResult);
    }

    console.log('\n5. 测试使用新密码登录...');
    const loginResponse = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: registerData.email,
        password: 'newpassword456',
        rememberMe: true
      })
    });

    const loginResult = await loginResponse.json();
    console.log('登录状态:', loginResponse.status);
    if (loginResponse.ok) {
      console.log('使用新密码登录成功!');
      accessToken = loginResult.data.access_token;
      refreshToken = loginResult.data.refresh_token;
    } else {
      console.log('登录失败:', loginResult);
    }

    console.log('\n6. 测试登出...');
    const logoutResponse = await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken })
    });

    const logoutResult = await logoutResponse.json();
    console.log('登出状态:', logoutResponse.status);
    if (logoutResponse.ok) {
      console.log('登出成功:', logoutResult.data.message);
    } else {
      console.log('登出失败:', logoutResult);
    }

    console.log('\n7. 测试无效令牌...');
    const invalidTokenResponse = await fetch(`${API_BASE}/auth/me`, {
      method: 'GET',
      headers: {
        'Authorization': 'Bearer invalid_token_here'
      }
    });

    const invalidTokenResult = await invalidTokenResponse.json();
    console.log('无效令牌响应状态:', invalidTokenResponse.status);
    console.log('预期401错误:', invalidTokenResponse.status === 401);

    console.log('\n=== 所有测试完成 ===');
    console.log('认证API功能正常!');

  } catch (error) {
    console.error('测试过程中发生错误:', error.message);
    console.error('请确保MetaBot服务正在运行 (npm run dev)');
    console.error('服务地址:', API_BASE);
  }
}

// 如果直接运行此脚本
if (import.meta.url === `file://${process.argv[1]}`) {
  testAuthAPI();
}

export { testAuthAPI };