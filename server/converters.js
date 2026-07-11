const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const heicConvert = require('heic-convert');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegInstaller = require('@ffmpeg-installer/ffmpeg');
const ffprobeInstaller = require('@ffprobe-installer/ffprobe');
const { PDFDocument, rgb, StandardFonts } = require('pdf-lib');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const { Document, Packer, Paragraph, TextRun } = require('docx');
const AdmZip = require('adm-zip');
const node7z = require('node-7z');
const sevenBin = require('7zip-bin');
const Tesseract = require('tesseract.js');
const musicMetadata = require('music-metadata');
const nodeId3 = require('node-id3');

// Configure FFmpeg binary paths
ffmpeg.setFfmpegPath(ffmpegInstaller.path);
ffmpeg.setFfprobePath(ffprobeInstaller.path);

const pathTo7zip = sevenBin.path7za;

/**
 * Image Conversion Engine
 */
async function convertImage(inputPath, outputPath, targetFormat, options = {}) {
    let buffer = fs.readFileSync(inputPath);

    // Handle HEIC/HEIF format (needs decompression before feeding to Sharp)
    const ext = path.extname(inputPath).toLowerCase();
    if (ext === '.heic' || ext === '.heif') {
        buffer = await heicConvert({
            buffer: buffer,
            format: 'JPEG',
            quality: 1
        });
    }

    let image = sharp(buffer);

    // 1. Handling Cropping
    if (options.crop) {
        const { x, y, width, height } = options.crop;
        image = image.extract({
            left: Math.round(x),
            top: Math.round(y),
            width: Math.round(width),
            height: Math.round(height)
        });
    }

    // 2. Handling Resizing
    if (options.resize && (options.resize.width || options.resize.height)) {
        image = image.resize(
            options.resize.width ? Math.round(options.resize.width) : null,
            options.resize.height ? Math.round(options.resize.height) : null,
            { fit: 'inside', withoutEnlargement: true }
        );
    }

    // 2b. Advanced Image Operations
    if (options.grayscale) {
        image = image.grayscale();
    }
    if (options.invert) {
        image = image.negate();
    }
    if (options.rotate) {
        image = image.rotate(parseInt(options.rotate));
    }
    if (options.flipHorizontal) {
        image = image.flop();
    }
    if (options.flipVertical) {
        image = image.flip();
    }

    // 3. Handling EXIF Metadata Strip (Privacy)
    // Sharp strips metadata by default. To preserve it, we call .withMetadata().
    // If stripMetadata option is FALSE, we keep it, otherwise we strip.
    if (!options.stripMetadata) {
        image = image.withMetadata();
    }

    // 4. Formats and Compression
    const quality = options.quality !== undefined ? parseInt(options.quality) : 80;
    const format = targetFormat.toLowerCase();

    if (format === 'jpeg' || format === 'jpg') {
        image = image.jpeg({ quality });
    } else if (format === 'webp') {
        image = image.webp({ quality });
    } else if (format === 'png') {
        // PNG uses lossless compression level 0-9, compressionLevel 9 is best compression
        // We can map quality 0-100 to compression level 0-9
        const compressionLevel = Math.min(9, Math.max(0, Math.round((100 - quality) / 10)));
        image = image.png({ compressionLevel, palette: quality < 80 });
    } else if (format === 'svg') {
        // Raster to SVG vectorization container wrapper (Base64)
        // High fidelity presentation
        const metadata = await image.metadata();
        const base64Data = (await image.png().toBuffer()).toString('base64');
        const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${metadata.width} ${metadata.height}" width="${metadata.width}" height="${metadata.height}">
  <image width="100%" height="100%" href="data:image/png;base64,${base64Data}" />
</svg>`;
        fs.writeFileSync(outputPath, svgContent);
        return;
    }

    await image.toFile(outputPath);
}

/**
 * Audio / Video Conversion and Tweaker Engine
 */
function convertMedia(inputPath, outputPath, targetFormat, options = {}) {
    return new Promise((resolve, reject) => {
        let command = ffmpeg(inputPath);

        // 1. Trimming (seekInput and duration)
        if (options.trim) {
            const { start, duration } = options.trim;
            if (start !== undefined && start !== null && start !== '00:00:00' && start !== '0' && start !== 0) {
                command = command.seekInput(start);
            }
            if (duration !== undefined && duration !== null) {
                command = command.duration(duration);
            }
        }

        // 2. Video parameters
        const isVideoTarget = ['mp4', 'mkv', 'avi', 'mov'].includes(targetFormat.toLowerCase());
        if (isVideoTarget) {
            if (options.videoBitrate) {
                command = command.videoBitrate(options.videoBitrate);
            }
            if (options.fps) {
                command = command.fps(parseInt(options.fps));
            }
            if (options.resolution) {
                command = command.size(options.resolution); // e.g. "1280x720"
            }
            // Set video codec based on format
            if (targetFormat.toLowerCase() === 'mp4') {
                command = command.videoCodec('libx264').audioCodec('aac');
            } else if (targetFormat.toLowerCase() === 'mov') {
                command = command.videoCodec('libx264').audioCodec('aac');
            }
        }

        // 3. Audio parameters
        if (options.audioBitrate) {
            command = command.audioBitrate(options.audioBitrate);
        }
        if (options.sampleRate) {
            command = command.audioFrequency(parseInt(options.sampleRate));
        }
        if (options.channels) {
            command = command.audioChannels(parseInt(options.channels));
        }

        // Set audio-only codec defaults
        const format = targetFormat.toLowerCase();
        if (format === 'mp3') {
            command = command.toFormat('mp3').audioCodec('libmp3lame');
        } else if (format === 'wav') {
            command = command.toFormat('wav');
        } else if (format === 'flac') {
            command = command.toFormat('flac');
        } else if (format === 'm4a') {
            command = command.toFormat('ipod').audioCodec('aac'); // m4a is ipod container in ffmpeg
        } else {
            command = command.toFormat(format);
        }

        command
            .on('end', () => resolve())
            .on('error', (err) => reject(err))
            .save(outputPath);
    });
}

/**
 * Helper to sanitize text for WinAnsiEncoding (used by standard PDF-lib fonts).
 * Prevents "WinAnsiEncoding does not support character" exceptions during PDF generation.
 */
function sanitizeTextForPDF(text) {
    if (!text) return '';
    return text
        .replace(/[\u201c\u201d]/g, '"') // smart double quotes
        .replace(/[\u2018\u2019]/g, "'") // smart single quotes
        .replace(/\u2014/g, '-')         // em dash
        .replace(/\u2013/g, '-')         // en dash
        .replace(/\u2022/g, '*')         // bullet
        .replace(/[^\x20-\x7E\xA0-\xFF]/g, ''); // strip any non-WinAnsi characters
}

/**
 * Document Conversion Engine
 */
async function convertDocument(inputPath, outputPath, targetFormat, options = {}) {
    const format = targetFormat.toLowerCase();
    const ext = path.extname(inputPath).toLowerCase();

    if (ext === '.docx' && format === 'pdf') {
        // High fidelity Docx -> HTML -> PDF page flow
        const result = await mammoth.convertToHtml({ path: inputPath });
        const html = result.value;
        
        // Clean tags and split paragraphs to render in PDF using pdf-lib
        const pdfDoc = await PDFDocument.create();
        const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
        
        let page = pdfDoc.addPage([612, 792]); // Letter size
        let { width, height } = page.getSize();
        
        const margin = 50;
        let y = height - margin;
        
        // Clean simple HTML parsing
        const paragraphs = html.split(/<\/p>|<\/h1>|<\/h2>|<\/h3>|<\/li>/i);
        
        for (const p of paragraphs) {
            // Strip tags
            let text = p.replace(/<[^>]*>/g, '').trim();
            if (!text) continue;

            const isHeader = p.match(/<h[1-3]/i);
            const currentFont = isHeader ? fontBold : font;
            const fontSize = isHeader ? 16 : 11;
            const leading = fontSize * 1.4;

            // Simple text wrapping
            const words = text.split(' ');
            let line = '';
            
            for (const word of words) {
                const testLine = line + word + ' ';
                const textWidth = currentFont.widthOfTextAtSize(sanitizeTextForPDF(testLine), fontSize);
                
                if (textWidth > (width - margin * 2) && line !== '') {
                    if (y < margin + leading) {
                        page = pdfDoc.addPage([612, 792]);
                        y = height - margin;
                    }
                    page.drawText(sanitizeTextForPDF(line.trim()), { x: margin, y, size: fontSize, font: currentFont, color: rgb(0.1, 0.1, 0.1) });
                    y -= leading;
                    line = word + ' ';
                } else {
                    line = testLine;
                }
            }
            
            if (line) {
                if (y < margin + leading) {
                    page = pdfDoc.addPage([612, 792]);
                    y = height - margin;
                }
                page.drawText(sanitizeTextForPDF(line.trim()), { x: margin, y, size: fontSize, font: currentFont, color: rgb(0.1, 0.1, 0.1) });
                y -= leading * 1.5; // Double space between paragraphs
            }
        }
        
        const pdfBytes = await pdfDoc.save();
        fs.writeFileSync(outputPath, pdfBytes);

    } else if (ext === '.pdf' && format === 'docx') {
        // PDF to DOCX text structure extraction
        const dataBuffer = fs.readFileSync(inputPath);
        const pdfData = await pdfParse(dataBuffer);
        const lines = pdfData.text.split('\n');

        const paragraphs = lines.map(line => {
            return new Paragraph({
                children: [
                    new TextRun({
                        text: line.trim(),
                        font: 'Arial',
                        size: 24, // 12pt
                    })
                ],
                spacing: { after: 120 } // 6pt space after
            });
        });

        const doc = new Document({
            sections: [{
                properties: {},
                children: paragraphs
            }]
        });

        const buffer = await Packer.toBuffer(doc);
        fs.writeFileSync(outputPath, buffer);

    } else if (ext === '.pdf' && format === 'pdf') {
        // PDF Smart Compression Pipeline
        const dataBuffer = fs.readFileSync(inputPath);
        const srcDoc = await PDFDocument.load(dataBuffer);
        const pdfDoc = await PDFDocument.create();
        
        const pageIndices = srcDoc.getPageIndices();
        const copiedPages = await pdfDoc.copyPages(srcDoc, pageIndices);
        copiedPages.forEach(page => pdfDoc.addPage(page));
        
        const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
        fs.writeFileSync(outputPath, pdfBytes);

    } else if (ext === '.txt' && format === 'pdf') {
        // TXT to PDF layout conversion
        const rawText = fs.readFileSync(inputPath, 'utf8');
        const text = rawText.replace(/\r/g, ''); // Clean Windows carriage returns
        const pdfDoc = await PDFDocument.create();
        const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
        
        let page = pdfDoc.addPage([612, 792]); // Letter size
        let { width, height } = page.getSize();
        
        const margin = 50;
        let y = height - margin;
        const leading = 14;
        
        const lines = text.split('\n');
        for (const line of lines) {
            const words = line.split(' ');
            let currentLine = '';
            
            for (const word of words) {
                const testLine = currentLine + word + ' ';
                const textWidth = font.widthOfTextAtSize(sanitizeTextForPDF(testLine), 11);
                
                if (textWidth > (width - margin * 2) && currentLine !== '') {
                    if (y < margin + leading) {
                        page = pdfDoc.addPage([612, 792]);
                        y = height - margin;
                    }
                    page.drawText(sanitizeTextForPDF(currentLine.trim()), { x: margin, y, size: 11, font, color: rgb(0.1, 0.1, 0.1) });
                    y -= leading;
                    currentLine = word + ' ';
                } else {
                    currentLine = testLine;
                }
            }
            
            if (currentLine) {
                if (y < margin + leading) {
                    page = pdfDoc.addPage([612, 792]);
                    y = height - margin;
                }
                page.drawText(sanitizeTextForPDF(currentLine.trim()), { x: margin, y, size: 11, font, color: rgb(0.1, 0.1, 0.1) });
                y -= leading;
            }
        }
        
        const pdfBytes = await pdfDoc.save();
        fs.writeFileSync(outputPath, pdfBytes);

    } else if (ext === '.pdf' && format === 'txt') {
        // PDF to TXT text extraction
        const dataBuffer = fs.readFileSync(inputPath);
        const pdfData = await pdfParse(dataBuffer);
        fs.writeFileSync(outputPath, pdfData.text);

    } else if (ext === '.txt' && format === 'docx') {
        // TXT to DOCX generation
        const rawText = fs.readFileSync(inputPath, 'utf8');
        const text = rawText.replace(/\r/g, ''); // Clean Windows carriage returns
        const lines = text.split('\n');
        const paragraphs = lines.map(line => {
            return new Paragraph({
                children: [
                    new TextRun({
                        text: line.trim(),
                        font: 'Arial',
                        size: 24, // 12pt
                    })
                ],
                spacing: { after: 120 }
            });
        });

        const doc = new Document({
            sections: [{
                properties: {},
                children: paragraphs
            }]
        });

        const buffer = await Packer.toBuffer(doc);
        fs.writeFileSync(outputPath, buffer);

    } else if (format === 'epub') {
        // Custom lightweight EPUB zip generator using adm-zip
        // Handles epub creation from text or docx source
        let textContent = '';
        let title = 'Converted Ebook';

        if (ext === '.docx') {
            const result = await mammoth.extractRawText({ path: inputPath });
            textContent = result.value;
        } else if (ext === '.pdf') {
            const dataBuffer = fs.readFileSync(inputPath);
            const pdfData = await pdfParse(dataBuffer);
            textContent = pdfData.text;
        } else {
            textContent = fs.readFileSync(inputPath, 'utf8');
        }
        textContent = textContent.replace(/\r/g, ''); // Clean Windows carriage returns

        const zip = new AdmZip();

        // 1. mimetype (MUST be first and uncompressed)
        zip.addFile('mimetype', Buffer.from('application/epub+zip'));
        const mimetypeEntry = zip.getEntry('mimetype');
        if (mimetypeEntry) {
            mimetypeEntry.header.method = 0; // 0 = STORED (No compression)
        }

        // 2. META-INF/container.xml
        const containerXml = `<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`;
        zip.addFile('META-INF/container.xml', Buffer.from(containerXml));

        // 3. OEBPS/content.opf
        const contentOpf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="BookID" version="2.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf">
    <dc:title>${title}</dc:title>
    <dc:language>en</dc:language>
    <dc:creator>File Converter Personalize</dc:creator>
    <dc:identifier id="BookID">urn:uuid:converter-${Date.now()}</dc:identifier>
  </metadata>
  <manifest>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
    <item id="chapter1" href="chapter1.xhtml" media-type="application/xhtml+xml"/>
  </manifest>
  <spine toc="ncx">
    <itemref idref="chapter1"/>
  </spine>
</package>`;
        zip.addFile('OEBPS/content.opf', Buffer.from(contentOpf));

        // 4. OEBPS/toc.ncx
        const tocNcx = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE ncx PUBLIC "-//NISO//DTD NCX 2005-1//EN" "http://www.daisy.org/z3986/2005/ncx-2005-1.dtd">
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx-2005-1/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="urn:uuid:converter-${Date.now()}"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle>
    <text>${title}</text>
  </docTitle>
  <navMap>
    <navPoint id="navPoint-1" playOrder="1">
      <navLabel>
        <text>Chapter 1</text>
      </navLabel>
      <content src="chapter1.xhtml"/>
    </navPoint>
  </navMap>
</ncx>`;
        zip.addFile('OEBPS/toc.ncx', Buffer.from(tocNcx));

        // 5. OEBPS/chapter1.xhtml
        const htmlParagraphs = textContent.split('\n')
            .map(line => line.trim())
            .filter(line => line.length > 0)
            .map(line => `<p>${line.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`)
            .join('\n');

        const chapter1Html = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.1//EN" "http://www.w3.org/TR/xhtml11/DTD/xhtml11.dtd">
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
  <title>Chapter 1</title>
</head>
<body>
  <h1>Converted Content</h1>
  ${htmlParagraphs}
</body>
</html>`;
        zip.addFile('OEBPS/chapter1.xhtml', Buffer.from(chapter1Html));

        zip.writeZip(outputPath);
    } else {
        throw new Error(`Unsupported document conversion: ${ext} to ${format}`);
    }
}

/**
 * Optical Character Recognition Engine
 */
async function runOCR(inputPath, outputPath, targetFormat, options = {}) {
    const lang = options.language || 'eng';
    
    // Tesseract OCR processing
    const worker = await Tesseract.createWorker(lang);
    const { data: { text } } = await worker.recognize(inputPath);
    await worker.terminate();

    const format = targetFormat.toLowerCase();
    if (format === 'docx') {
        const paragraphs = text.split('\n').map(line => {
            return new Paragraph({
                children: [new TextRun({ text: line.trim(), font: 'Arial', size: 24 })],
                spacing: { after: 120 }
            });
        });
        const doc = new Document({
            sections: [{ children: paragraphs }]
        });
        const buffer = await Packer.toBuffer(doc);
        fs.writeFileSync(outputPath, buffer);
    } else {
        // Output as txt
        fs.writeFileSync(outputPath, text);
    }
}

/**
 * Archive Engine (Unpack and Pack ZIP, RAR, 7Z)
 */
function convertArchive(inputPath, outputPath, targetFormat, options = {}) {
    return new Promise((resolve, reject) => {
        const format = targetFormat.toLowerCase();
        
        // Decompression Pipeline (Unpack)
        if (options.mode === 'unpack') {
            const ext = path.extname(inputPath).toLowerCase();
            if (ext === '.zip') {
                try {
                    const zip = new AdmZip(inputPath);
                    zip.extractAllTo(outputPath, true);
                    resolve();
                } catch (e) {
                    reject(e);
                }
            } else if (ext === '.7z' || ext === '.rar') {
                const myStream = node7z.extractFull(inputPath, outputPath, {
                    $bin: pathTo7zip
                });
                myStream.on('end', () => resolve());
                myStream.on('error', (err) => reject(err));
            } else {
                reject(new Error(`Unsupported decompression file extension: ${ext}`));
            }
        } 
        // Compression Pipeline (Pack)
        else {
            const sourceDir = inputPath; // If packing, inputPath is the directory to pack
            if (!fs.existsSync(sourceDir)) {
                return reject(new Error(`Source directory does not exist: ${sourceDir}`));
            }

            if (format === 'zip') {
                try {
                    const zip = new AdmZip();
                    zip.addLocalFolder(sourceDir);
                    zip.writeZip(outputPath);
                    resolve();
                } catch (e) {
                    reject(e);
                }
            } else if (format === '7z') {
                // Compress folder using 7zip-bin
                const myStream = node7z.add(outputPath, path.join(sourceDir, '*'), {
                    $bin: pathTo7zip
                });
                myStream.on('end', () => resolve());
                myStream.on('error', (err) => reject(err));
            } else {
                reject(new Error(`Unsupported compression format requested: ${format}`));
            }
        }
    });
}

/**
 * Metadata Editor (View and Edit MP3 Tags, EXIF metadata)
 */
async function getMetadata(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const stats = fs.statSync(filePath);
    
    let meta = {
        name: path.basename(filePath),
        size: stats.size,
        type: ext.substring(1),
        created: stats.birthtime,
    };

    if (['.mp3', '.flac', '.m4a', '.wav'].includes(ext)) {
        try {
            const musicMeta = await musicMetadata.parseFile(filePath);
            meta = {
                ...meta,
                title: musicMeta.common.title || '',
                artist: musicMeta.common.artist || '',
                album: musicMeta.common.album || '',
                genre: musicMeta.common.genre ? musicMeta.common.genre.join(', ') : '',
                duration: musicMeta.format.duration || 0,
                bitrate: musicMeta.format.bitrate || 0,
                sampleRate: musicMeta.format.sampleRate || 0,
            };
        } catch (e) {
            console.error("Error reading audio metadata:", e);
        }
    } else if (['.jpg', '.jpeg', '.png'].includes(ext)) {
        try {
            const image = sharp(filePath);
            const imageMeta = await image.metadata();
            meta = {
                ...meta,
                width: imageMeta.width,
                height: imageMeta.height,
                density: imageMeta.density || '',
                space: imageMeta.space || '',
                hasExif: !!imageMeta.exif,
            };
        } catch (e) {
            console.error("Error reading image metadata:", e);
        }
    }
    return meta;
}

async function writeMetadata(filePath, metadata) {
    const ext = path.extname(filePath).toLowerCase();
    
    if (ext === '.mp3') {
        const tags = {};
        if (metadata.title !== undefined) tags.title = metadata.title;
        if (metadata.artist !== undefined) tags.artist = metadata.artist;
        if (metadata.album !== undefined) tags.album = metadata.album;
        if (metadata.genre !== undefined) tags.genre = metadata.genre;
        
        nodeId3.write(tags, filePath);
    } 
    // Metadata stripping for image EXIF can also be done inline in conversion, 
    // but this gives a direct API to update files.
}

module.exports = {
    convertImage,
    convertMedia,
    convertDocument,
    runOCR,
    convertArchive,
    getMetadata,
    writeMetadata
};
