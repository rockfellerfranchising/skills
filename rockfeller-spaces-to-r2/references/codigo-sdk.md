# Código e SDK

## Padrões de exposição

Classifique cada caminho de leitura antes de editar. Um mesmo projeto pode ter mais de um padrão.

| Padrão              | Sinal no código                                                                       | O que fazer                                                                               |
| ------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Rota da app         | `GetObjectCommand` dentro de uma rota ou handler autenticado. O banco guarda só a key | Trocar só o cliente. A rota e a URL da app continuam iguais                               |
| Presigned           | `getSignedUrl(...)` para GET ou PUT                                                   | Manter o presigned no endpoint S3 do R2, sem trocar por URL pública                       |
| URL pública montada | `https://${bucket}.${region}.digitaloceanspaces.com/${key}` ou CDN do Spaces          | Montar com `R2_PUBLIC_BASE_URL` + `/` + key                                               |
| URL pública salva   | Coluna, JSON ou HTML no banco com `digitaloceanspaces.com`                            | Montar a URL nova no código e reescrever o banco ([reescrita de URLs](reescrita-urls.md)) |

Com bucket público, qualquer pessoa que tenha a key lê o objeto. Não exponha `R2_PUBLIC_BASE_URL` em fluxos que hoje passam por rota autenticada ou presigned.

## Cliente S3 para R2

```ts
const s3 = new S3Client({
	endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
	region: 'auto',
	credentials: {
		accessKeyId: env.R2_ACCESS_KEY_ID,
		secretAccessKey: env.R2_SECRET_ACCESS_KEY,
	},
	forcePathStyle: true,
	requestChecksumCalculation: 'WHEN_REQUIRED',
	responseChecksumValidation: 'WHEN_REQUIRED',
});
```

- O endpoint nunca leva o bucket. Passe o bucket em `Bucket` em cada comando.
- A partir da 3.729, o `@aws-sdk/client-s3` calcula checksums CRC por padrão. Por isso use `WHEN_REQUIRED` nas duas opções.
- Em clientes que geram presigned URLs, remova também `flexibleChecksumsMiddleware`. Sem isso, a URL assinada inclui `x-amz-checksum-*`/`x-amz-sdk-checksum-*` que o R2 não confere, e o upload falha com `SignatureDoesNotMatch`. A referência é `members/apps/api/src/modules/storage/storage.service.ts`.

    ```ts
    presignClient.middlewareStack.remove('flexibleChecksumsMiddleware');
    ```

- Remova defaults como `region || 'nyc3'` e `endpoint || https://${region}.digitaloceanspaces.com`. O endpoint passa a vir do account ID.
- Se o projeto tem um único adapter de storage (por exemplo `lib/storage.ts` no `crm_wade`), altere só ele. Se o cliente é criado em vários lugares (por exemplo `talk`), centralize numa factory só se a mudança ficar menor. Senão, ajuste cada ponto.
- Mantenha o comportamento de "storage desligado" quando ele existir. No `crm_wade`, preview e development ficam sem credenciais de propósito e usam o fallback.

## ACL e metadados

- Remova `ACL: 'public-read'`/`'private'` de `PutObjectCommand`, `CopyObjectCommand`, `Upload` (lib-storage) e `CreateMultipartUploadCommand`. Remova também `PutObjectAclCommand`/`PutBucketAclCommand`.
- O front não deve mandar `x-amz-acl` num upload presigned.
- `ContentType`, `CacheControl`, `ContentDisposition` e `Metadata` continuam funcionando.

## Presigned

- **POST não existe no R2.** Troque `createPresignedPost` por `getSignedUrl(client, new PutObjectCommand({ Bucket, Key, ContentType }), { expiresIn })`. O front passa a fazer `PUT` com o mesmo `Content-Type`.
- O POST policy limitava tamanho e tipo. Para manter essas regras, valide antes de assinar e confira com `HeadObjectCommand` depois do upload.
- Se `@aws-sdk/s3-presigned-post` ou `s3-request-presigner` estiver instalado mas sem uso, mencione isso no relatório. Não remova dependências sem combinar com o usuário.
- Upload direto do browser depende de CORS no bucket (`PUT`/`GET`/`HEAD`, header `Content-Type`, expor `ETag`). Pergunte se o CORS já está configurado. Esta skill não o cria.

## Multipart

- `@aws-sdk/lib-storage` (`Upload`) funciona no R2 com o cliente acima.
- No R2, todas as partes têm de ter o mesmo tamanho, exceto a última, e cada uma precisa de pelo menos 5 MiB. Use um `partSize` fixo.

## Hosts e domínio fora do storage

Atualize, sem apagar fallbacks legados de que o usuário ainda precise:

- `next.config.*` em `images.remotePatterns`/`domains`: adicione o host de `R2_PUBLIC_BASE_URL`. O host do Spaces só sai depois de reescrever o banco e passar a janela de rollback.
- CSP (`img-src`, `media-src`, `connect-src`): inclua o domínio público. Quando houver upload direto do browser, inclua também `https://<account>.r2.cloudflarestorage.com`.
- Templates de e-mail, notificações e seeds com o domínio do Spaces fixo no código: troque por uma variável ou por `R2_PUBLIC_BASE_URL`.
- Docs internas, `.env.example` e README do projeto.

## Testes

- Atualize os mocks e fixtures que usam envs `SPACES_*` ou endpoint do Spaces.
- Quando já houver teste de storage, inclua um caso para a URL pública montada (sem barra dupla) e outro para a ausência de `ACL`.

## Repositórios de referência

| Repo       | O que ver                                                                                                                     |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `members`  | Cliente S3 + R2 com checksums e presigned multipart; `docs/api/storage.md` (CORS); `apps/api/scripts/rewrite-storage-urls.ts` |
| `rockclub` | Migração Spaces → R2 já concluída, com `R2_PUBLIC_BASE_URL` e bucket público por domínio                                      |
| `videos`   | `packages/storage/src/r2-gateway.ts` com client-s3 + lib-storage                                                              |

Projetos que ainda usavam Spaces no último levantamento: `crm_wade`, `talk`, `messaging`, `ITSM`, `db-backup`, `rockclub-server` e `rockclub-client` (só o host no `next.config`). Confirme o estado atual no próprio repositório.
