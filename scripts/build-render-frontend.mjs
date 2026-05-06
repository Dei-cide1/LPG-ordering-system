import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const repoRoot = process.cwd();
const sourceDir = path.join(repoRoot, 'frontend');
const outputDir = path.join(repoRoot, 'dist', 'frontend');
const configPath = path.join(outputDir, 'assets', 'js', 'core', 'config', 'config.js');
const apiBaseUrl = String(process.env.RENDER_API_BASE_URL || '').trim();

await mkdir(path.dirname(outputDir), { recursive: true });
await cp(sourceDir, outputDir, { recursive: true });

if (apiBaseUrl !== '') {
    const configSource = await readFile(configPath, 'utf8');
    const normalizedApiBaseUrl = apiBaseUrl.replace(/\/+$/, '');
    await writeFile(
        configPath,
        configSource.replace(
            "var renderConfiguredApiBaseUrl = '';",
            `var renderConfiguredApiBaseUrl = '${normalizedApiBaseUrl}';`
        ),
        'utf8'
    );
}
