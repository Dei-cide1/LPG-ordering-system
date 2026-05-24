const fs = require('fs');
const path = require('path');

function getHtmlFiles(dir, files = []) {
    const list = fs.readdirSync(dir);
    for (const item of list) {
        const fullPath = path.join(dir, item);
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory()) {
            getHtmlFiles(fullPath, files);
        } else if (item.endsWith('.html')) {
            files.push(fullPath);
        }
    }
    return files;
}

const frontendDir = path.join(__dirname, '..', 'frontend');
const htmlFiles = getHtmlFiles(frontendDir);

console.log(`Found ${htmlFiles.length} HTML files.`);

let updatedCount = 0;

for (const file of htmlFiles) {
    let content = fs.readFileSync(file, 'utf8');
    
    // Check if the file already has a rel="icon" tag
    if (/rel=["']icon["']/i.test(content)) {
        // If it has a data URI SVG, let's update it to /assets/images/logo.png
        if (content.includes('data:image/svg+xml')) {
            content = content.replace(
                /<link\s+rel=["']icon["']\s+href=["']data:image\/svg\+xml[^"']+["']\s*\/?>/i,
                '<link rel="icon" href="/assets/images/logo.png" />'
            );
            fs.writeFileSync(file, content, 'utf8');
            console.log(`Updated SVG icon to logo.png in: ${path.relative(frontendDir, file)}`);
            updatedCount++;
        } else {
            console.log(`Already has icon link in: ${path.relative(frontendDir, file)}`);
        }
        continue;
    }
    
    // Otherwise, inject it inside <head> after the viewport meta tag
    const viewportMetaPattern = /<meta\s+name=["']viewport["']\s+content=["'][^"']+["']\s*\/?>/i;
    if (viewportMetaPattern.test(content)) {
        content = content.replace(viewportMetaPattern, (match) => {
            return `${match}\n    <link rel="icon" href="/assets/images/logo.png" />`;
        });
        fs.writeFileSync(file, content, 'utf8');
        console.log(`Injected icon link in: ${path.relative(frontendDir, file)}`);
        updatedCount++;
    } else {
        // Fallback: inject after <head>
        if (/<head>/i.test(content)) {
            content = content.replace(/<head>/i, '<head>\n    <link rel="icon" href="/assets/images/logo.png" />');
            fs.writeFileSync(file, content, 'utf8');
            console.log(`Injected after <head> in: ${path.relative(frontendDir, file)}`);
            updatedCount++;
        } else {
            console.log(`Warning: No <head> tag found in: ${path.relative(frontendDir, file)}`);
        }
    }
}

console.log(`Successfully updated ${updatedCount} files.`);
