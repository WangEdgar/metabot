// MetaBot 启动助手
// 为HTML工具提供真正的服务启动功能

const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

class MetaBotLauncher {
    constructor() {
        this.projectDir = process.cwd();
        this.startScript = path.join(this.projectDir, 'start_fixed.bat');
        this.logFile = path.join(this.projectDir, 'metabot_launcher.log');
    }

    log(message) {
        const timestamp = new Date().toISOString();
        const logMessage = `[${timestamp}] ${message}\n`;
        console.log(logMessage);
        fs.appendFileSync(this.logFile, logMessage, 'utf8');
    }

    startService() {
        return new Promise((resolve, reject) => {
            this.log('Starting MetaBot service...');
            
            if (!fs.existsSync(this.startScript)) {
                const error = `Start script not found: ${this.startScript}`;
                this.log(`ERROR: ${error}`);
                reject(new Error(error));
                return;
            }

            // 启动服务
            exec(`start "" "${this.startScript}"`, (error, stdout, stderr) => {
                if (error) {
                    this.log(`ERROR starting service: ${error.message}`);
                    reject(error);
                } else {
                    this.log('Service started successfully');
                    
                    // 等待服务启动
                    setTimeout(() => {
                        this.log('Service should be running now');
                        resolve({
                            success: true,
                            message: 'MetaBot service started',
                            urls: {
                                web: 'http://localhost:9100/web/',
                                api: 'http://localhost:9100/api/',
                                memory: 'http://localhost:8100/',
                                health: 'http://localhost:9100/api/health'
                            }
                        });
                    }, 5000);
                }
            });
        });
    }

    stopService() {
        return new Promise((resolve) => {
            this.log('Stopping MetaBot service...');
            
            // 停止Node.js进程
            exec('taskkill /F /IM node.exe /T', (error) => {
                if (error) {
                    this.log(`No Node.js processes found or error: ${error.message}`);
                }
                
                // 停止tsx进程
                exec('taskkill /F /IM tsx.exe /T', (error) => {
                    if (error) {
                        this.log(`No tsx processes found or error: ${error.message}`);
                    }
                    
                    this.log('All MetaBot processes stopped');
                    resolve({
                        success: true,
                        message: 'MetaBot services stopped',
                        stopped: ['node.exe', 'tsx.exe']
                    });
                });
            });
        });
    }

    checkStatus() {
        return new Promise((resolve) => {
            this.log('Checking service status...');
            
            // 检查端口9100
            exec('netstat -ano | findstr :9100', (error, stdout) => {
                const port9100Active = stdout && stdout.includes('LISTENING');
                
                // 检查端口8100
                exec('netstat -ano | findstr :8100', (error, stdout) => {
                    const port8100Active = stdout && stdout.includes('LISTENING');
                    
                    // 检查进程
                    exec('tasklist /FI "IMAGENAME eq node.exe"', (error, stdout) => {
                        const nodeRunning = stdout && stdout.includes('node.exe');
                        
                        const status = {
                            port9100: port9100Active ? 'active' : 'inactive',
                            port8100: port8100Active ? 'active' : 'inactive',
                            nodeProcess: nodeRunning ? 'running' : 'stopped',
                            timestamp: new Date().toISOString()
                        };
                        
                        this.log(`Status: ${JSON.stringify(status)}`);
                        resolve({
                            success: true,
                            status: status,
                            urls: {
                                web: 'http://localhost:9100/web/',
                                api: 'http://localhost:9100/api/',
                                memory: 'http://localhost:8100/',
                                health: 'http://localhost:9100/api/health'
                            }
                        });
                    });
                });
            });
        });
    }

    openAllPages() {
        this.log('Opening all MetaBot pages...');
        
        const urls = [
            'http://localhost:9100/web/',
            'http://localhost:9100/api/',
            'http://localhost:8100/',
            'http://localhost:9100/api/health'
        ];
        
        urls.forEach((url, index) => {
            setTimeout(() => {
                exec(`start "" "${url}"`);
                this.log(`Opened: ${url}`);
            }, index * 500);
        });
        
        return {
            success: true,
            message: 'All pages opened',
            urls: urls
        };
    }
}

// 如果直接运行此脚本
if (require.main === module) {
    const launcher = new MetaBotLauncher();
    const action = process.argv[2] || 'status';
    
    switch (action) {
        case 'start':
            launcher.startService()
                .then(result => console.log(JSON.stringify(result, null, 2)))
                .catch(error => console.error(JSON.stringify({ error: error.message }, null, 2)));
            break;
            
        case 'stop':
            launcher.stopService()
                .then(result => console.log(JSON.stringify(result, null, 2)));
            break;
            
        case 'status':
            launcher.checkStatus()
                .then(result => console.log(JSON.stringify(result, null, 2)));
            break;
            
        case 'open':
            const result = launcher.openAllPages();
            console.log(JSON.stringify(result, null, 2));
            break;
            
        default:
            console.log(JSON.stringify({
                error: 'Unknown action',
                availableActions: ['start', 'stop', 'status', 'open']
            }, null, 2));
    }
}

module.exports = MetaBotLauncher;