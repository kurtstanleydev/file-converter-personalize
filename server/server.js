const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { 
    convertImage, 
    convertMedia, 
    convertDocument, 
    runOCR, 
    convertArchive, 
    getMetadata, 
    writeMetadata 
} = require('./converters');
const { startCleanupScheduler } = require('./cleanup');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Directories setup
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const CONVERTED_DIR = path.join(__dirname, 'converted');

if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR);
if (!fs.existsSync(CONVERTED_DIR)) fs.mkdirSync(CONVERTED_DIR);

// Start Auto-Destruct Cleanup Scheduler
startCleanupScheduler(UPLOADS_DIR, CONVERTED_DIR);

// Multer Config for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        // Create a unique job directory for each upload set
        const jobId = req.body.jobId || uuidv4();
        req.jobId = jobId; // pass it back
        const jobPath = path.join(UPLOADS_DIR, jobId);
        if (!fs.existsSync(jobPath)) {
            fs.mkdirSync(jobPath);
        }
        cb(null, jobPath);
    },
    filename: (req, file, cb) => {
        // Keep original filename to preserve name layouts
        cb(null, file.originalname);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 100 * 1024 * 1024 } // 100MB max file size
});

// In-memory conversion job status tracker
const conversionJobs = {};

/**
 * 1. Upload Route
 */
app.post('/api/upload', upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        const jobId = req.jobId;
        const filePath = req.file.path;
        
        // Retrieve metadata immediately
        const metadata = await getMetadata(filePath);

        res.json({
            message: 'File uploaded successfully',
            jobId: jobId,
            filename: req.file.filename,
            metadata: metadata
        });
    } catch (error) {
        console.error('Upload handling error:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * 2. Get File Metadata Route
 */
app.get('/api/metadata/:jobId/:filename', async (req, res) => {
    try {
        const { jobId, filename } = req.params;
        const filePath = path.join(UPLOADS_DIR, jobId, filename);
        
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ error: 'File not found' });
        }

        const metadata = await getMetadata(filePath);
        res.json(metadata);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * 3. Update File Metadata (e.g. mp3 tags)
 */
app.post('/api/metadata/edit', async (req, res) => {
    try {
        const { jobId, filename, tags } = req.body;
        const filePath = path.join(UPLOADS_DIR, jobId, filename);

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ error: 'File not found' });
        }

        await writeMetadata(filePath, tags);
        const updatedMeta = await getMetadata(filePath);

        res.json({ message: 'Metadata updated successfully', metadata: updatedMeta });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * 4. Trigger Conversion Route
 */
app.post('/api/convert', async (req, res) => {
    const { jobId, filename, targetFormat, options = {} } = req.body;
    
    if (!jobId || !filename || !targetFormat) {
        return res.status(400).json({ error: 'Missing parameters: jobId, filename, or targetFormat' });
    }

    const inputPath = path.join(UPLOADS_DIR, jobId, filename);
    if (!fs.existsSync(inputPath)) {
        return res.status(404).json({ error: 'Source file does not exist' });
    }

    // Prepare outputs
    const jobConvertedDir = path.join(CONVERTED_DIR, jobId);
    if (!fs.existsSync(jobConvertedDir)) {
        fs.mkdirSync(jobConvertedDir);
    }

    const ext = path.extname(filename);
    const baseName = path.basename(filename, ext);
    let outputFilename = `${baseName}.${targetFormat.toLowerCase()}`;
    if (options.outputName) {
        const userBase = path.basename(options.outputName, path.extname(options.outputName));
        outputFilename = `${userBase}.${targetFormat.toLowerCase()}`;
    }
    
    // Decompression output filename will compile to a .zip of the uncompressed contents
    if (options.mode === 'unpack' && ['7z', 'rar', 'zip'].includes(ext.substring(1))) {
        outputFilename = `${baseName}_extracted.zip`;
    }
    
    const outputPath = path.join(jobConvertedDir, outputFilename);
    const jobKey = `${jobId}/${filename}`;

    // Initialize job status
    conversionJobs[jobKey] = {
        status: 'processing',
        progress: 10,
        outputFilename,
        downloadUrl: `/api/download/${jobId}/${outputFilename}`
    };

    res.json({ message: 'Conversion started', jobKey });

    // Process conversion in background
    (async () => {
        try {
            const extInput = ext.toLowerCase();
            const formatOutput = targetFormat.toLowerCase();

            console.log(`Processing conversion: ${filename} (${extInput}) -> ${formatOutput}`);

            // A. OCR Routing
            if (options.ocrEnabled) {
                conversionJobs[jobKey].progress = 30;
                await runOCR(inputPath, outputPath, formatOutput, options);
            }
            // B. Image Category
            else if (['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.svg'].includes(extInput)) {
                conversionJobs[jobKey].progress = 40;
                await convertImage(inputPath, outputPath, formatOutput, options);
            }
            // C. Audio/Video Category
            else if (['.mp4', '.mkv', '.avi', '.mov', '.mp3', '.wav', '.flac', '.m4a'].includes(extInput)) {
                conversionJobs[jobKey].progress = 40;
                // Update progress on active encoding
                await convertMedia(inputPath, outputPath, formatOutput, options);
            }
            // D. Document Category
            else if (['.pdf', '.docx', '.epub', '.txt'].includes(extInput) || formatOutput === 'epub') {
                conversionJobs[jobKey].progress = 30;
                await convertDocument(inputPath, outputPath, formatOutput, options);
            }
            // E. Archive Category
            else if (['.zip', '.rar', '.7z'].includes(extInput) || ['zip', '7z'].includes(formatOutput)) {
                conversionJobs[jobKey].progress = 20;

                if (options.mode === 'unpack') {
                    // Extract files to temporary workspace, and then pack into zip for download
                    const tempExtractPath = path.join(UPLOADS_DIR, jobId, `_extracted_${baseName}`);
                    if (!fs.existsSync(tempExtractPath)) fs.mkdirSync(tempExtractPath);

                    try {
                        await convertArchive(inputPath, tempExtractPath, '', { mode: 'unpack' });
                        // Pack back to zip for single file client download
                        await convertArchive(tempExtractPath, outputPath, 'zip', { mode: 'pack' });
                    } finally {
                        // Clean temp extraction directory immediately, even on error
                        if (fs.existsSync(tempExtractPath)) {
                            fs.rmSync(tempExtractPath, { recursive: true, force: true });
                        }
                    }
                } else {
                    // Standard packing (packing files to zip/7z)
                    // If packing, inputPath is the folder/files, outputPath is target archive
                    await convertArchive(inputPath, outputPath, formatOutput, { mode: 'pack' });
                }
            } else {
                throw new Error(`Unsupported format conversion pipeline from ${extInput} to ${formatOutput}`);
            }

            conversionJobs[jobKey].status = 'completed';
            conversionJobs[jobKey].progress = 100;
            console.log(`Conversion completed successfully: ${outputFilename}`);
        } catch (err) {
            console.error(`Conversion failed for ${filename}:`, err);
            conversionJobs[jobKey].status = 'failed';
            conversionJobs[jobKey].progress = 100;
            conversionJobs[jobKey].error = err.message;
        }
    })();
});

/**
 * 5. Poll Job Status Route
 */
app.get('/api/status/:jobId/:filename', (req, res) => {
    const { jobId, filename } = req.params;
    const jobKey = `${jobId}/${filename}`;
    const job = conversionJobs[jobKey];

    if (!job) {
        return res.status(404).json({ error: 'Job not found' });
    }

    res.json(job);
});

/**
 * 6. File Download Route
 */
app.get('/api/download/:jobId/:filename', (req, res) => {
    const { jobId, filename } = req.params;
    const filePath = path.join(CONVERTED_DIR, jobId, filename);

    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'Converted file not found or expired' });
    }

    res.download(filePath);
});

/**
 * 7. Manual File Deletion Route (Auto-Destruct Bypass)
 */
app.post('/api/delete', (req, res) => {
    const { jobId, filename, isConverted } = req.body;
    
    if (!jobId || !filename) {
        return res.status(400).json({ error: 'Missing jobId or filename' });
    }

    const folder = isConverted ? CONVERTED_DIR : UPLOADS_DIR;
    const filePath = path.join(folder, jobId, filename);

    try {
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
            console.log(`Manually deleted: ${filePath}`);
        }
        res.json({ message: 'File deleted successfully' });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

/**
 * 8. Download All Converted Files as ZIP (Batch Download)
 */
app.get('/api/download-all/:jobId', (req, res) => {
    const { jobId } = req.params;
    const jobConvertedDir = path.join(CONVERTED_DIR, jobId);

    if (!fs.existsSync(jobConvertedDir)) {
        return res.status(404).json({ error: 'No converted files found for this session' });
    }

    try {
        const files = fs.readdirSync(jobConvertedDir);
        // Filter only files (no directories)
        const fileList = files.filter(file => {
            const filePath = path.join(jobConvertedDir, file);
            return fs.statSync(filePath).isFile();
        });

        if (fileList.length === 0) {
            return res.status(404).json({ error: 'No converted files available to download' });
        }

        const zip = new AdmZip();
        fileList.forEach(file => {
            zip.addLocalFile(path.join(jobConvertedDir, file));
        });

        const zipBuffer = zip.toBuffer();
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', `attachment; filename=converted_files_${jobId}.zip`);
        res.send(zipBuffer);
    } catch (e) {
        console.error("Error creating batch download zip:", e);
        res.status(500).json({ error: e.message });
    }
});

app.listen(PORT, () => {
    console.log(`Converter Backend Universal Engine running on port ${PORT}`);
});
