import { zip } from 'fflate';

export const TAMANHO_MAXIMO_BACKUP_BYTES = 5 * 1024 * 1024; // 5 MB (limite do bucket e do banco)
export const TAMANHO_MAXIMO_BRUTO_BYTES = 25 * 1024 * 1024; // 25 MB antes da compactacao
export const MAX_ARQUIVOS_POR_BACKUP = 30;

// Extensoes bloqueadas por seguranca no laboratorio (preservando formatos de aulas e codigo)
const EXTENSOES_BLOQUEADAS = new Set([
    'exe', 'msi', 'bat', 'cmd', 'com', 'scr', 'pif',
    'vbs', 'vbe', 'wsf', 'wsh', 'ps1', 'psm1', 'reg',
    'lnk', 'dll', 'sys', 'drv', 'cpl', 'hta',
    'apk', 'ipa', 'dmg', 'pkg', 'deb', 'rpm', 'appimage',
    'iso', 'img', 'vhd', 'vhdx', 'jar'
]);

// Formatos que ja possuem compressao interna (level 0 acelera o empacotamento)
const EXTENSOES_JA_COMPRIMIDAS = new Set([
    'zip', 'rar', '7z', 'gz', 'bz2', 'xz',
    'docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp',
    'pdf', 'jpg', 'jpeg', 'png', 'webp', 'gif', 'avif',
    'mp3', 'aac', 'ogg', 'm4a', 'mp4', 'mkv', 'webm', 'mov',
    'woff', 'woff2'
]);

export const formatarTamanhoBytes = (bytes) => {
    const valor = Number(bytes) || 0;
    if (valor <= 0) return '0 B';
    if (valor < 1024) return `${valor} B`;
    if (valor < 1024 * 1024) return `${(valor / 1024).toFixed(1).replace('.', ',')} KB`;
    return `${(valor / (1024 * 1024)).toFixed(2).replace('.', ',')} MB`;
};

const obterExtensao = (nomeArquivo = '') => {
    const partes = String(nomeArquivo).trim().toLowerCase().split('.');
    if (partes.length < 2) return '';
    return partes[partes.length - 1];
};

const removerExtensao = (nomeArquivo = '') => {
    const limpo = String(nomeArquivo).trim();
    const ultimoPonto = limpo.lastIndexOf('.');
    return ultimoPonto > 0 ? limpo.slice(0, ultimoPonto) : limpo;
};

const sanitizarNomeBase = (texto = '') => {
    const normalizado = String(texto)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9._-]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^[-.]+|[-.]+$/g, '');

    return normalizado.slice(0, 80) || 'backup-aula';
};

const sanitizarEntradaZip = (nomeArquivo = '') => {
    const apenasNome = String(nomeArquivo)
        .replace(/\\/g, '/')
        .split('/')
        .pop()
        ?.trim();

    return apenasNome || 'arquivo';
};

const garantirNomeUnico = (nomeOriginal, nomesUsados) => {
    if (!nomesUsados.has(nomeOriginal.toLowerCase())) {
        nomesUsados.add(nomeOriginal.toLowerCase());
        return nomeOriginal;
    }

    const extensao = obterExtensao(nomeOriginal);
    const base = removerExtensao(nomeOriginal);
    let contador = 2;
    let candidato = extensao ? `${base} (${contador}).${extensao}` : `${base} (${contador})`;

    while (nomesUsados.has(candidato.toLowerCase())) {
        contador++;
        candidato = extensao ? `${base} (${contador}).${extensao}` : `${base} (${contador})`;
    }

    nomesUsados.add(candidato.toLowerCase());
    return candidato;
};

const gerarNomeDownloadZip = (arquivos) => {
    if (arquivos.length === 1) {
        const base = sanitizarNomeBase(removerExtensao(arquivos[0].name));
        return `${base}.zip`;
    }

    const agora = new Date();
    const ano = agora.getFullYear();
    const mes = String(agora.getMonth() + 1).padStart(2, '0');
    const dia = String(agora.getDate()).padStart(2, '0');
    return `backup-aula-${ano}-${mes}-${dia}.zip`;
};

const validarAssinaturaZip = async (arquivo) => {
    const cabecalho = new Uint8Array(await arquivo.slice(0, 4).arrayBuffer());
    if (cabecalho.length < 4) return false;

    const assinaturaPK = cabecalho[0] === 0x50 && cabecalho[1] === 0x4b;
    const arquivoLocal = cabecalho[2] === 0x03 && cabecalho[3] === 0x04;
    const zipVazio = cabecalho[2] === 0x05 && cabecalho[3] === 0x06;

    return assinaturaPK && (arquivoLocal || zipVazio);
};

/**
 * Valida a lista de arquivos selecionados antes de iniciar a compactacao.
 * Retorna { valido: boolean, erro?: string, arquivos: File[], tamanhoBrutoTotal: number }
 */
export const validarArquivosSelecionados = (fileList) => {
    const arquivos = Array.from(fileList || []).filter(Boolean);

    if (arquivos.length === 0) {
        return {
            valido: false,
            erro: 'Selecione pelo menos um arquivo para fazer backup.',
            arquivos: [],
            tamanhoBrutoTotal: 0
        };
    }

    if (arquivos.length > MAX_ARQUIVOS_POR_BACKUP) {
        return {
            valido: false,
            erro: `Você pode selecionar no máximo ${MAX_ARQUIVOS_POR_BACKUP} arquivos por backup.`,
            arquivos: [],
            tamanhoBrutoTotal: 0
        };
    }

    let tamanhoBrutoTotal = 0;

    for (const arquivo of arquivos) {
        const extensao = obterExtensao(arquivo.name);

        if (extensao && EXTENSOES_BLOQUEADAS.has(extensao)) {
            return {
                valido: false,
                erro: `O tipo de arquivo ".${extensao}" (${arquivo.name}) não é permitido por segurança.`,
                arquivos: [],
                tamanhoBrutoTotal: 0
            };
        }

        if (arquivo.size <= 0) {
            return {
                valido: false,
                erro: `O arquivo "${arquivo.name}" está vazio e não pode ser enviado.`,
                arquivos: [],
                tamanhoBrutoTotal: 0
            };
        }

        tamanhoBrutoTotal += arquivo.size;
    }

    if (tamanhoBrutoTotal > TAMANHO_MAXIMO_BRUTO_BYTES) {
        return {
            valido: false,
            erro: `Os arquivos selecionados somam ${formatarTamanhoBytes(tamanhoBrutoTotal)} e excedem o limite máximo para compactação (${formatarTamanhoBytes(TAMANHO_MAXIMO_BRUTO_BYTES)}).`,
            arquivos: [],
            tamanhoBrutoTotal
        };
    }

    return {
        valido: true,
        arquivos,
        tamanhoBrutoTotal
    };
};

const compactarEntradasAsync = (entradas) => {
    return new Promise((resolve, reject) => {
        zip(entradas, (err, dadosCompactados) => {
            if (err) {
                reject(err);
                return;
            }
            resolve(dadosCompactados);
        });
    });
};

/**
 * Valida e gera o Blob .zip pronto para upload no bucket privado backup-aluno.
 * Caso o aluno selecione apenas 1 arquivo que ja seja .zip valido, reaproveita-o sem dupla compactacao.
 */
export const prepararPacoteBackupZip = async (fileList, onProgresso = null) => {
    const validacao = validarArquivosSelecionados(fileList);
    if (!validacao.valido) {
        throw new Error(validacao.erro);
    }

    const { arquivos } = validacao;
    const reportar = (percentual) => {
        if (typeof onProgresso === 'function') {
            onProgresso(Math.min(100, Math.max(0, Math.round(percentual))));
        }
    };

    reportar(10);

    // Atalho limpo: 1 unico arquivo que ja e .zip valido
    if (arquivos.length === 1 && obterExtensao(arquivos[0].name) === 'zip') {
        const arquivoZip = arquivos[0];
        const zipValido = await validarAssinaturaZip(arquivoZip);

        if (!zipValido) {
            throw new Error(`O arquivo "${arquivoZip.name}" não é um arquivo ZIP válido.`);
        }

        if (arquivoZip.size > TAMANHO_MAXIMO_BACKUP_BYTES) {
            throw new Error(
                `O arquivo ZIP tem ${formatarTamanhoBytes(arquivoZip.size)} e ultrapassa o limite de ${formatarTamanhoBytes(TAMANHO_MAXIMO_BACKUP_BYTES)}.`
            );
        }

        reportar(100);

        return {
            blob: new Blob([arquivoZip], { type: 'application/zip' }),
            nomeDownload: gerarNomeDownloadZip(arquivos),
            tamanhoBytes: arquivoZip.size,
            quantidadeArquivos: 1,
            nomesArquivos: [sanitizarEntradaZip(arquivoZip.name)]
        };
    }

    // Leitura dos arquivos selecionados
    const entradasZip = {};
    const nomesUsados = new Set();
    const nomesArquivos = [];

    for (let i = 0; i < arquivos.length; i++) {
        const arquivo = arquivos[i];
        const nomeSeguro = garantirNomeUnico(sanitizarEntradaZip(arquivo.name), nomesUsados);
        const extensao = obterExtensao(nomeSeguro);
        const bytes = new Uint8Array(await arquivo.arrayBuffer());
        const nivelCompressao = EXTENSOES_JA_COMPRIMIDAS.has(extensao) ? 0 : 6;

        entradasZip[nomeSeguro] = [bytes, { level: nivelCompressao }];
        nomesArquivos.push(nomeSeguro);

        reportar(10 + ((i + 1) / arquivos.length) * 55);
    }

    // Compactacao assincrona via fflate
    reportar(75);
    const bytesZip = await compactarEntradasAsync(entradasZip);
    reportar(95);

    if (bytesZip.byteLength > TAMANHO_MAXIMO_BACKUP_BYTES) {
        throw new Error(
            `O arquivo compactado ficou com ${formatarTamanhoBytes(bytesZip.byteLength)} e ultrapassa o limite de ${formatarTamanhoBytes(TAMANHO_MAXIMO_BACKUP_BYTES)}. Reduza o tamanho dos arquivos e tente novamente.`
        );
    }

    const blob = new Blob([bytesZip], { type: 'application/zip' });
    reportar(100);

    return {
        blob,
        nomeDownload: gerarNomeDownloadZip(arquivos),
        tamanhoBytes: blob.size,
        quantidadeArquivos: nomesArquivos.length,
        nomesArquivos
    };
};