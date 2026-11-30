#!/usr/bin/env bun
// Confere se um objeto existente responde pela URL pública do R2 (domínio custom).
// Não usa credenciais. Uso: check-r2-public-url.ts <R2_PUBLIC_BASE_URL> <key> [--origin https://app.exemplo]
const [baseArg, keyArg, ...rest] = process.argv.slice(2);
if (!baseArg || !keyArg) {
	console.error(
		'Usage: check-r2-public-url.ts <public-base-url> <existing-key> [--origin <origin>]',
	);
	process.exit(2);
}

const originIndex = rest.indexOf('--origin');
const origin = originIndex >= 0 ? rest[originIndex + 1] : undefined;
const warnings: string[] = [];

let base: URL;
try {
	base = new URL(baseArg);
} catch {
	console.error('Base URL inválida.');
	process.exit(2);
}
if (base.protocol !== 'https:') warnings.push('a base não usa https');
if (/digitaloceanspaces\.com$/i.test(base.hostname))
	warnings.push('a base ainda aponta para o Spaces');
if (/\.r2\.dev$/i.test(base.hostname))
	warnings.push(
		'r2.dev é limitado e não deve ser usado em produção; use o domínio custom',
	);
if (/\.r2\.cloudflarestorage\.com$/i.test(base.hostname))
	warnings.push('este é o endpoint S3 (privado), não a URL pública');
if (baseArg.endsWith('/'))
	warnings.push('R2_PUBLIC_BASE_URL deve ficar sem barra final');

const key = keyArg
	.replace(/^\/+/, '')
	.split('/')
	.map(encodeURIComponent)
	.join('/');
const url = `${baseArg.replace(/\/+$/, '')}/${key}`;
const headers: Record<string, string> = origin ? { Origin: origin } : {};

let response = await fetch(url, {
	method: 'HEAD',
	headers,
	redirect: 'manual',
});
if (response.status === 405 || response.status === 501) {
	response = await fetch(url, {
		method: 'GET',
		headers: { ...headers, Range: 'bytes=0-0' },
		redirect: 'manual',
	});
}

const show = (name: string) => response.headers.get(name) ?? '-';
console.log(`status: ${response.status}`);
console.log(`content-type: ${show('content-type')}`);
console.log(`content-length: ${show('content-length')}`);
console.log(`cache-control: ${show('cache-control')}`);
console.log(`cf-cache-status: ${show('cf-cache-status')}`);
if (origin)
	console.log(
		`access-control-allow-origin: ${show('access-control-allow-origin')}`,
	);
for (const warning of warnings) console.log(`aviso: ${warning}`);

const ok = response.status >= 200 && response.status < 300;
if (!ok) {
	const hint =
		response.status === 404
			? 'objeto ausente no bucket (cópia incompleta?) ou key/prefixo diferente'
			: response.status === 401 || response.status === 403
				? 'domínio público não liberado no bucket ou bloqueado por WAF/regra'
				: response.status >= 300 && response.status < 400
					? `redirect para ${show('location')}`
					: 'falha inesperada';
	console.log(`falhou: ${hint}`);
	process.exit(1);
}
if (origin && show('access-control-allow-origin') === '-') {
	console.log(
		'aviso: sem CORS para essa origem; só importa se o browser busca o objeto via fetch/XHR',
	);
}
console.log('ok');
