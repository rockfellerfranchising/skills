#!/usr/bin/env bun
// Lista pontos de uso do DigitalOcean Spaces que precisam de revisão na migração para R2.
// Read-only. Em arquivos .env*, imprime só o nome da variável; nunca o valor.
import { readdir, readFile, stat } from 'node:fs/promises';
import { basename, extname, join, relative } from 'node:path';

const root = process.argv[2];
if (!root) {
	console.error('Usage: scan-spaces-usage.ts <directory>');
	process.exit(2);
}

const skipDirs = new Set([
	'node_modules',
	'.git',
	'dist',
	'build',
	'.next',
	'.turbo',
	'coverage',
	'out',
	'.vercel',
	'.output',
	'.code-review-graph',
]);
const extensions = new Set([
	'.ts',
	'.tsx',
	'.js',
	'.jsx',
	'.mjs',
	'.cjs',
	'.json',
	'.md',
	'.mdx',
	'.yml',
	'.yaml',
	'.toml',
	'.hbs',
	'.html',
	'.ejs',
	'.sql',
	'.prisma',
	'.py',
	'.sh',
]);
const skipFiles = new Set([
	'package-lock.json',
	'pnpm-lock.yaml',
	'yarn.lock',
	'bun.lock',
]);

type Pattern = { label: string; test: RegExp };
const patterns: Pattern[] = [
	{ label: 'domínio Spaces', test: /digitaloceanspaces\.com/i },
	{
		label: 'env Spaces',
		test: /\b(?:DO_SPACES_\w+|SPACES_\w+|DO_ACCESS_KEY_ID|DO_SECRET_ACCESS_KEY|DO_REGION)\b/,
	},
	{ label: 'cliente S3', test: /new S3Client\s*\(|new (?:AWS\.)?S3\s*\(/ },
	{
		label: 'região DO fixa',
		test: /['"`](?:nyc3|sfo2|sfo3|ams3|sgp1|fra1|blr1|syd1|lon1|tor1|atl1)['"`]/,
	},
	{
		label: 'ACL',
		test: /\bACL\s*:|x-amz-acl|Put(?:Object|Bucket)AclCommand/,
	},
	{
		label: 'presigned POST (não existe no R2)',
		test: /createPresignedPost|s3-presigned-post/,
	},
	{ label: 'presigned URL', test: /getSignedUrl\s*\(/ },
	{
		label: 'multipart',
		test: /new Upload\s*\(|CreateMultipartUploadCommand/,
	},
	{
		label: 'opção do cliente',
		test: /forcePathStyle|requestChecksumCalculation|flexibleChecksumsMiddleware/,
	},
	{
		label: 'host de imagem/CSP',
		test: /remotePatterns|img-src|connect-src|media-src/,
	},
];
const storageHint = /spaces|s3|storage|bucket|r2|digitalocean/i;

function isEnvFile(name: string): boolean {
	return name.startsWith('.env') || name.endsWith('.env');
}

function redact(line: string): string {
	return line
		.replace(
			/((?:KEY|SECRET|TOKEN|PASSWORD)\w*\s*[=:]\s*)(['"]?)[^'"\s,]+\2/gi,
			'$1<redacted>',
		)
		.trim()
		.slice(0, 180);
}

async function walk(directory: string): Promise<string[]> {
	const result: string[] = [];
	for (const entry of await readdir(directory)) {
		if (skipDirs.has(entry)) continue;
		const path = join(directory, entry);
		const info = await stat(path).catch(() => undefined);
		if (!info) continue;
		if (info.isDirectory()) result.push(...(await walk(path)));
		else if (
			!skipFiles.has(entry) &&
			info.size < 2_000_000 &&
			(isEnvFile(entry) ||
				extensions.has(extname(entry)) ||
				entry === 'Dockerfile')
		) {
			result.push(path);
		}
	}
	return result;
}

const counts = new Map<string, number>();
const files = await walk(root);

for (const file of files) {
	const name = basename(file);
	const lines = (await readFile(file, 'utf8')).split('\n');
	const env = isEnvFile(name);
	for (const [index, line] of lines.entries()) {
		for (const pattern of patterns) {
			if (!pattern.test.test(line)) continue;
			if (
				pattern.label === 'host de imagem/CSP' &&
				!/digitalocean|r2|cdn/i.test(line)
			)
				continue;
			if (
				pattern.label === 'presigned URL' ||
				pattern.label === 'multipart'
			) {
				if (!storageHint.test(file) && !storageHint.test(line))
					continue;
			}
			counts.set(pattern.label, (counts.get(pattern.label) ?? 0) + 1);
			const shown = env
				? `${line.split('=')[0]?.trim() ?? ''}=<valor omitido>`
				: redact(line);
			console.log(
				`${relative(root, file)}:${index + 1}: [${pattern.label}] ${shown}`,
			);
		}
	}
}

console.log('\nResumo (hipóteses; confirme no fluxo real):');
if (counts.size === 0) console.log('  nenhum uso de Spaces encontrado');
for (const [label, count] of counts) console.log(`  ${label}: ${count}`);
