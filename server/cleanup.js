const fs = require('fs');
const path = require('path');

const CLEANUP_INTERVAL = 10 * 60 * 1000; // 10 minutes
const MAX_FILE_AGE = 60 * 60 * 1000; // 1 hour (Auto-Destruct)

function cleanDirectory(dirPath) {
    if (!fs.existsSync(dirPath)) return;

    fs.readdir(dirPath, (err, files) => {
        if (err) {
            console.error(`Error reading directory ${dirPath} for cleanup:`, err);
            return;
        }

        const now = Date.now();
        files.forEach(file => {
            const filePath = path.join(dirPath, file);
            fs.stat(filePath, (err, stats) => {
                if (err) {
                    console.error(`Error statting file ${filePath}:`, err);
                    return;
                }

                // If it's a directory (like our individual job directories), check recursively or check its own age
                if (stats.isDirectory()) {
                    // Check age of directory itself
                    if (now - stats.mtimeMs > MAX_FILE_AGE) {
                        fs.rm(filePath, { recursive: true, force: true }, (err) => {
                            if (err) {
                                console.error(`Error deleting directory ${filePath}:`, err);
                            } else {
                                console.log(`Auto-destructed directory: ${filePath}`);
                            }
                        });
                    } else {
                        // Recursively clean files inside
                        cleanDirectory(filePath);
                    }
                } else {
                    // It's a file, delete if older than MAX_FILE_AGE
                    if (now - stats.mtimeMs > MAX_FILE_AGE) {
                        fs.unlink(filePath, (err) => {
                            if (err) {
                                console.error(`Error deleting file ${filePath}:`, err);
                            } else {
                                console.log(`Auto-destructed file: ${filePath}`);
                            }
                        });
                    }
                }
            });
        });
    });
}

function startCleanupScheduler(uploadsDir, convertedDir) {
    console.log(`Auto-destruct scheduler started. Cleaning up files older than 1 hour every 10 minutes...`);
    
    // Run immediately on start
    cleanDirectory(uploadsDir);
    cleanDirectory(convertedDir);

    setInterval(() => {
        console.log(`Running scheduled auto-destruct cleanup...`);
        cleanDirectory(uploadsDir);
        cleanDirectory(convertedDir);
    }, CLEANUP_INTERVAL);
}

module.exports = {
    startCleanupScheduler,
    cleanDirectory
};
