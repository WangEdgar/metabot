import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const sourceDir = path.join(__dirname, '..', 'src', 'memory', 'static');
const destDir = path.join(__dirname, '..', 'dist', 'memory', 'static');

try {
  // Check if source directory exists
  if (!fs.existsSync(sourceDir)) {
    console.log(`Source directory does not exist: ${sourceDir}`);
    process.exit(0);
  }

  // Create destination directory if it doesn't exist
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }

  // Copy files recursively
  function copyRecursive(src, dst) {
    if (!fs.existsSync(src)) return;

    const stats = fs.statSync(src);
    if (stats.isDirectory()) {
      if (!fs.existsSync(dst)) {
        fs.mkdirSync(dst, { recursive: true });
      }
      const items = fs.readdirSync(src);
      for (const item of items) {
        copyRecursive(path.join(src, item), path.join(dst, item));
      }
    } else {
      fs.copyFileSync(src, dst);
    }
  }

  copyRecursive(sourceDir, destDir);
  console.log(`Copied ${sourceDir} to ${destDir}`);
} catch (error) {
  console.error(`Error copying static files: ${error.message}`);
  process.exit(1);
}