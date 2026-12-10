<script setup>
    import { ref, computed, onMounted } from 'vue';
    import {
        Archive,
        Upload,
        Download,
        Trash2,
        RefreshCw,
        Clock,
        AlertTriangle,
        FileArchive,
        File,
        Loader2,
        ShieldCheck,
        X,
        Plus
    } from '@lucide/vue';

    import Card from '@/components/ui/Card.vue';
    import Button from '@/components/ui/Button.vue';
    import Badge from '@/components/ui/Badge.vue';
    import Modal from '@/components/ui/Modal.vue';
    import Skeleton from '@/components/ui/Skeleton.vue';

    import { useAlunoBackup } from '../composables/useAlunoBackup';
    import {
        formatarTamanhoBytes,
        validarArquivosSelecionados,
        TAMANHO_MAXIMO_BACKUP_BYTES,
        MAX_ARQUIVOS_POR_BACKUP
    } from '../utils/backupZip';

    const {
        backup,
        carregando,
        salvando,
        baixando,
        excluindo,
        ocupado,
        possuiBackup,
        etapaEnvio,
        progressoCompactacao,
        infoExpiracao,
        erro,
        carregarBackup,
        enviarBackup,
        baixarBackup,
        excluirBackup
    } = useAlunoBackup();

    const inputArquivoRef = ref(null);
    const arquivosSelecionados = ref([]);
    const arrastandoSobre = ref(false);
    const erroValidacaoLocal = ref('');
    const modalSubstituirAberto = ref(false);
    const modalExcluirAberto = ref(false);

    const formatadorDataHora = new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short'
    });

    const formatarDataHora = (valorIso) => {
        if (!valorIso) return '-';
        const data = new Date(valorIso);
        if (Number.isNaN(data.getTime())) return '-';
        return formatadorDataHora.format(data);
    };

    const listaArquivosNoZip = computed(() => {
        return Array.isArray(backup.value?.nomes_arquivos)
            ? backup.value.nomes_arquivos
            : [];
    });

    const tamanhoSelecionadoBruto = computed(() => {
        return arquivosSelecionados.value.reduce((total, item) => total + (item.size || 0), 0);
    });

    const textoEtapaEnvio = computed(() => {
        if (etapaEnvio.value === 'compactando') {
            return `Compactando arquivos em ZIP (${progressoCompactacao.value}%)...`;
        }
        if (etapaEnvio.value === 'enviando') {
            return 'Enviando backup para o servidor...';
        }
        if (etapaEnvio.value === 'finalizando') {
            return 'Finalizando e atualizando seu backup...';
        }
        return 'Processando backup...';
    });

    const percentualProgressoVisual = computed(() => {
        if (etapaEnvio.value === 'compactando') {
            return Math.max(8, Math.round(progressoCompactacao.value * 0.55));
        }
        if (etapaEnvio.value === 'enviando') return 82;
        if (etapaEnvio.value === 'finalizando') return 96;
        return 0;
    });

    const statusValidade = computed(() => {
        if (!infoExpiracao.value) {
            return {
                label: 'Disponível',
                badgeVariant: 'success',
                badgeClass: '',
                textoCurto: 'Válido por 30 dias'
            };
        }

        if (infoExpiracao.value.expirado) {
            return {
                label: 'Expirado',
                badgeVariant: 'destructive',
                badgeClass: '',
                textoCurto: 'Sujeito à remoção automática'
            };
        }

        if (infoExpiracao.value.proximoDeExpirar) {
            const dias = infoExpiracao.value.diasRestantes;
            return {
                label: 'Expira em breve',
                badgeVariant: 'outline',
                badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30',
                textoCurto: dias === 1 ? 'Expira em 1 dia' : `Expira em ${dias} dias`
            };
        }

        const dias = infoExpiracao.value.diasRestantes;
        return {
            label: 'Ativo',
            badgeVariant: 'success',
            badgeClass: '',
            textoCurto: dias === 1 ? 'Expira em 1 dia' : `Expira em ${dias} dias`
        };
    });

    const erroVisivel = computed(() => erroValidacaoLocal.value || erro.value);

    const limparErro = () => {
        erroValidacaoLocal.value = '';
        erro.value = '';
    };

    // Selecao e gerenciamento da fila local antes do envio
    const abrirSeletorArquivos = () => {
        if (ocupado.value) return;
        inputArquivoRef.value?.click();
    };

    const mesclarArquivosSelecionados = (novosArquivos) => {
        limparErro();
        const recebidos = Array.from(novosArquivos || []).filter(Boolean);
        if (recebidos.length === 0) return;

        const chavesExistentes = new Set(
            arquivosSelecionados.value.map(
                (item) => `${item.name}-${item.size}-${item.lastModified}`
            )
        );

        const combinados = [...arquivosSelecionados.value];
        recebidos.forEach((arquivo) => {
            const chave = `${arquivo.name}-${arquivo.size}-${arquivo.lastModified}`;
            if (!chavesExistentes.has(chave)) {
                chavesExistentes.add(chave);
                combinados.push(arquivo);
            }
        });

        const validacao = validarArquivosSelecionados(combinados);
        if (!validacao.valido) {
            erroValidacaoLocal.value = validacao.erro;
            return;
        }

        arquivosSelecionados.value = validacao.arquivos;
    };

    const aoSelecionarNoInput = (event) => {
        const files = event.target?.files;
        mesclarArquivosSelecionados(files);
        if (event.target) {
            event.target.value = '';
        }
    };

    const aoArrastarSobre = () => {
        if (ocupado.value) return;
        arrastandoSobre.value = true;
    };

    const aoSairArrasto = (event) => {
        if (event.currentTarget?.contains(event.relatedTarget)) return;
        arrastandoSobre.value = false;
    };

    const aoSoltarArquivos = (event) => {
        arrastandoSobre.value = false;
        if (ocupado.value) return;
        const files = event.dataTransfer?.files;
        mesclarArquivosSelecionados(files);
    };

    const removerArquivoSelecionado = (indice) => {
        if (ocupado.value) return;
        limparErro();
        arquivosSelecionados.value = arquivosSelecionados.value.filter((_, idx) => idx !== indice);
    };

    const limparSelecao = () => {
        if (ocupado.value) return;
        limparErro();
        arquivosSelecionados.value = [];
    };

    // Disparo do envio (com confirmacao obrigatoria quando ja existe backup ativo)
    const solicitarEnvioBackup = () => {
        if (ocupado.value || arquivosSelecionados.value.length === 0) return;

        const validacao = validarArquivosSelecionados(arquivosSelecionados.value);
        if (!validacao.valido) {
            erroValidacaoLocal.value = validacao.erro;
            return;
        }

        limparErro();

        if (possuiBackup.value) {
            modalSubstituirAberto.value = true;
            return;
        }

        executarEnvioBackup();
    };

    const executarEnvioBackup = async () => {
        modalSubstituirAberto.value = false;
        const sucesso = await enviarBackup(arquivosSelecionados.value);
        if (sucesso) {
            arquivosSelecionados.value = [];
            limparErro();
        }
    };

    const confirmarExclusaoBackup = async () => {
        const sucesso = await excluirBackup();
        if (sucesso) {
            modalExcluirAberto.value = false;
        }
    };

    onMounted(() => {
        carregarBackup();
    });
</script>

<template>
    <div class="w-full space-y-5 pb-12">
        <!-- Cabecalho da Pagina -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="space-y-1 min-w-0">
                <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                    Backup de Aula
                </h1>
                <p class="text-xs sm:text-sm text-muted-foreground">
                    Envie seus arquivos ao final da aula e baixe rapidamente na próxima, sem precisar entrar em nuvens externas.
                </p>
            </div>
        </div>

        <!-- Alerta de Erro (validacao ou operacao) -->
        <div
            v-if="erroVisivel"
            role="alert"
            class="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs sm:text-sm"
        >
            <AlertTriangle class="w-4 h-4 shrink-0 mt-0.5" />
            <span class="flex-1">{{ erroVisivel }}</span>
            <button
                type="button"
                aria-label="Fechar aviso"
                class="p-0.5 rounded hover:bg-red-500/15 transition-colors cursor-pointer"
                @click="limparErro"
            >
                <X class="w-4 h-4" />
            </button>
        </div>

        <!-- Estado de Carregamento Inicial -->
        <Card v-if="carregando" class="overflow-hidden">
            <div class="p-5 sm:p-6 space-y-5">
                <div class="flex items-center justify-between gap-4">
                    <div class="space-y-2 flex-1">
                        <Skeleton class="h-5 w-48" />
                        <Skeleton class="h-3.5 w-80 max-w-full" />
                    </div>
                    <Skeleton class="h-6 w-24 rounded-full" />
                </div>
                <Skeleton class="h-44 w-full rounded-xl" />
            </div>

            <div class="border-t border-border bg-muted/20 p-5 sm:p-6">
                <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Skeleton class="h-14 w-full rounded-lg" />
                    <Skeleton class="h-14 w-full rounded-lg" />
                    <Skeleton class="h-14 w-full rounded-lg" />
                </div>
            </div>
        </Card>

        <!-- Card Unico Principal -->
        <Card v-else class="overflow-hidden">
            <!-- Secao 1: Backup Ativo Salvo -->
            <div v-if="possuiBackup" class="border-b border-border bg-muted/20 p-5 sm:p-6 space-y-5">
                <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div class="flex items-center gap-3.5 min-w-0">
                        <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20">
                            <FileArchive class="w-5 h-5" />
                        </div>
                        <div class="min-w-0 space-y-0.5">
                            <div class="flex flex-wrap items-center gap-2">
                                <span class="text-xs font-medium text-muted-foreground">
                                    Backup atual salvo
                                </span>
                                <Badge
                                    :variant="statusValidade.badgeVariant"
                                    :class="statusValidade.badgeClass"
                                >
                                    {{ statusValidade.label }}
                                </Badge>
                            </div>
                            <h2
                                class="text-base sm:text-lg font-bold text-foreground truncate"
                                :title="backup.nome_download"
                            >
                                {{ backup.nome_download }}
                            </h2>
                        </div>
                    </div>

                    <div class="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                            type="button"
                            variant="default"
                            size="default"
                            :disabled="ocupado"
                            class="w-full sm:w-auto"
                            @click="baixarBackup"
                        >
                            <Loader2 v-if="baixando" class="w-4 h-4 mr-2 animate-spin" />
                            <Download v-else class="w-4 h-4 mr-2" />
                            {{ baixando ? 'Preparando download...' : 'Baixar Backup (.zip)' }}
                        </Button>

                        <Button
                            type="button"
                            variant="outline"
                            size="default"
                            :disabled="ocupado"
                            class="w-full sm:w-auto border-red-500/25 text-red-600 dark:text-red-400 hover:bg-red-500/10 hover:text-red-600 dark:hover:text-red-400"
                            @click="modalExcluirAberto = true"
                        >
                            <Trash2 class="w-4 h-4 mr-1.5" />
                            Excluir
                        </Button>
                    </div>
                </div>

                <!-- Metadados do Backup -->
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div class="rounded-lg border border-border bg-background p-3 space-y-0.5">
                        <span class="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                            Tamanho do ZIP
                        </span>
                        <p class="text-sm font-semibold text-foreground tabular-nums">
                            {{ formatarTamanhoBytes(backup.tamanho_bytes) }}
                        </p>
                    </div>

                    <div class="rounded-lg border border-border bg-background p-3 space-y-0.5">
                        <span class="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                            Salvo em
                        </span>
                        <p class="text-sm font-semibold text-foreground tabular-nums">
                            {{ formatarDataHora(backup.atualizado_em) }}
                        </p>
                    </div>

                    <div class="rounded-lg border border-border bg-background p-3 space-y-0.5">
                        <span class="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                            Validade
                        </span>
                        <p class="text-sm font-semibold text-foreground flex items-center gap-1.5">
                            <Clock class="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            <span class="truncate">{{ statusValidade.textoCurto }}</span>
                        </p>
                    </div>
                </div>

                <!-- Conteudo incluido no pacote ZIP -->
                <div v-if="listaArquivosNoZip.length > 0" class="space-y-2">
                    <p class="text-xs font-semibold text-muted-foreground">
                        Conteúdo do pacote ({{ backup.quantidade_arquivos }}
                        {{ backup.quantidade_arquivos === 1 ? 'arquivo' : 'arquivos' }})
                    </p>
                    <div class="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
                        <span
                            v-for="(nomeItem, indice) in listaArquivosNoZip"
                            :key="`${nomeItem}-${indice}`"
                            class="inline-flex items-center gap-1.5 max-w-full rounded-md border border-border bg-background px-2.5 py-1 text-xs text-foreground"
                        >
                            <File class="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            <span class="truncate max-w-[260px]" :title="nomeItem">{{ nomeItem }}</span>
                        </span>
                    </div>
                </div>
            </div>

            <!-- Secao 2: Envio / Substituicao -->
            <div class="p-5 sm:p-6 space-y-4">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div class="space-y-0.5">
                        <h2 class="text-sm sm:text-base font-bold text-foreground">
                            {{ possuiBackup ? 'Substituir backup atual' : 'Enviar arquivos da aula' }}
                        </h2>
                        <p class="text-xs text-muted-foreground">
                            {{
                                possuiBackup
                                    ? 'Selecione os novos arquivos para substituir o backup salvo acima.'
                                    : 'Selecione um ou mais arquivos. Eles serão compactados automaticamente em um único .zip.'
                            }}
                        </p>
                    </div>

                    <Badge variant="secondary" class="self-start sm:self-center shrink-0 tabular-nums">
                        Limite: {{ formatarTamanhoBytes(TAMANHO_MAXIMO_BACKUP_BYTES) }}
                    </Badge>
                </div>

                <input
                    ref="inputArquivoRef"
                    type="file"
                    multiple
                    class="hidden"
                    :disabled="ocupado"
                    @change="aoSelecionarNoInput"
                />

                <!-- Barra de Progresso durante Compactacao / Upload -->
                <div
                    v-if="salvando"
                    class="rounded-xl border border-primary/25 bg-primary/5 p-5 sm:p-6 space-y-3"
                >
                    <div class="flex items-center justify-between gap-3">
                        <div class="flex items-center gap-2.5 text-sm font-medium text-foreground">
                            <Loader2 class="w-4 h-4 animate-spin text-primary shrink-0" />
                            <span>{{ textoEtapaEnvio }}</span>
                        </div>
                        <span class="text-xs font-semibold text-primary tabular-nums">
                            {{ percentualProgressoVisual }}%
                        </span>
                    </div>

                    <div class="h-2 w-full rounded-full bg-muted overflow-hidden">
                        <div
                            class="h-full rounded-full bg-primary transition-all duration-300 ease-out"
                            :style="{ width: `${percentualProgressoVisual}%` }"
                        ></div>
                    </div>

                    <p class="text-xs text-muted-foreground">
                        Não feche esta aba até a conclusão do envio.
                    </p>
                </div>

                <!-- Area de Drag-and-Drop -->
                <div
                    v-else
                    role="button"
                    tabindex="0"
                    aria-label="Selecionar ou arrastar arquivos para backup"
                    class="rounded-xl border-2 border-dashed px-6 py-8 sm:py-10 text-center transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-ring"
                    :class="
                        arrastandoSobre
                            ? 'border-primary bg-primary/10'
                            : 'border-border bg-muted/20 hover:border-primary/50 hover:bg-muted/35'
                    "
                    @click="abrirSeletorArquivos"
                    @keydown.enter.prevent="abrirSeletorArquivos"
                    @keydown.space.prevent="abrirSeletorArquivos"
                    @dragenter.prevent="aoArrastarSobre"
                    @dragover.prevent="aoArrastarSobre"
                    @dragleave.prevent="aoSairArrasto"
                    @drop.prevent="aoSoltarArquivos"
                >
                    <div class="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-background border border-border shadow-sm text-primary">
                        <Upload class="w-5 h-5" />
                    </div>
                    <p class="text-sm font-semibold text-foreground">
                        {{
                            arrastandoSobre
                                ? 'Solte os arquivos aqui'
                                : 'Arraste os arquivos aqui ou clique para escolher'
                        }}
                    </p>
                    <p class="mt-1 text-xs text-muted-foreground">
                        Até {{ MAX_ARQUIVOS_POR_BACKUP }} arquivos por envio · Limite de
                        {{ formatarTamanhoBytes(TAMANHO_MAXIMO_BACKUP_BYTES) }} no pacote ZIP final
                    </p>
                </div>

                <!-- Fila de Arquivos Selecionados -->
                <div v-if="arquivosSelecionados.length > 0 && !salvando" class="space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <p class="text-xs font-semibold text-foreground tabular-nums">
                            {{ arquivosSelecionados.length }}
                            {{ arquivosSelecionados.length === 1 ? 'arquivo pronto' : 'arquivos prontos' }}
                            ({{ formatarTamanhoBytes(tamanhoSelecionadoBruto) }} antes da compactação)
                        </p>

                        <div class="flex items-center gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                class="h-7 px-2.5 text-xs"
                                @click="abrirSeletorArquivos"
                            >
                                <Plus class="w-3.5 h-3.5 mr-1" />
                                Adicionar mais
                            </Button>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                class="h-7 px-2 text-xs text-muted-foreground"
                                @click="limparSelecao"
                            >
                                Limpar
                            </Button>
                        </div>
                    </div>

                    <ul class="divide-y divide-border rounded-lg border border-border bg-background max-h-52 overflow-y-auto">
                        <li
                            v-for="(arquivo, indice) in arquivosSelecionados"
                            :key="`${arquivo.name}-${arquivo.size}-${indice}`"
                            class="flex items-center justify-between gap-3 px-3 py-2 text-xs sm:text-sm"
                        >
                            <div class="flex items-center gap-2.5 min-w-0">
                                <File class="w-4 h-4 text-muted-foreground shrink-0" />
                                <span class="font-medium text-foreground truncate" :title="arquivo.name">
                                    {{ arquivo.name }}
                                </span>
                            </div>

                            <div class="flex items-center gap-2 shrink-0">
                                <span class="text-xs text-muted-foreground tabular-nums">
                                    {{ formatarTamanhoBytes(arquivo.size) }}
                                </span>
                                <button
                                    type="button"
                                    aria-label="Remover arquivo da lista"
                                    class="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                                    @click="removerArquivoSelecionado(indice)"
                                >
                                    <X class="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </li>
                    </ul>

                    <div class="flex justify-end pt-1">
                        <Button
                            type="button"
                            variant="default"
                            size="default"
                            :disabled="ocupado"
                            class="w-full sm:w-auto"
                            @click="solicitarEnvioBackup"
                        >
                            <RefreshCw v-if="possuiBackup" class="w-4 h-4 mr-2" />
                            <Archive v-else class="w-4 h-4 mr-2" />
                            {{ possuiBackup ? 'Substituir Backup' : 'Compactar e Salvar Backup' }}
                        </Button>
                    </div>
                </div>
            </div>

            <!-- Secao 3: Faixa Horizontal de Regras -->
            <div class="border-t border-border bg-muted/20 px-5 py-4 sm:px-6 space-y-4">
                <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div class="flex items-start gap-2.5">
                        <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-background border border-border text-primary">
                            <RefreshCw class="w-4 h-4" />
                        </div>
                        <div class="space-y-0.5 text-xs">
                            <p class="font-semibold text-foreground">
                                1 backup ativo por aluno
                            </p>
                            <p class="text-muted-foreground leading-relaxed">
                                Cada novo envio substitui automaticamente o arquivo anterior.
                            </p>
                        </div>
                    </div>

                    <div class="flex items-start gap-2.5">
                        <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-background border border-border text-primary">
                            <FileArchive class="w-4 h-4" />
                        </div>
                        <div class="space-y-0.5 text-xs">
                            <p class="font-semibold text-foreground">
                                Compactação automática em ZIP
                            </p>
                            <p class="text-muted-foreground leading-relaxed">
                                Envie 1 ou vários arquivos juntos. Na próxima aula, extraia o .zip antes de editar.
                            </p>
                        </div>
                    </div>

                    <div class="flex items-start gap-2.5">
                        <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-background border border-border text-primary">
                            <Clock class="w-4 h-4" />
                        </div>
                        <div class="space-y-0.5 text-xs">
                            <p class="font-semibold text-foreground">
                                Validade de 30 dias
                            </p>
                            <p class="text-muted-foreground leading-relaxed">
                                Backups sem alteração há mais de 30 dias são removidos automaticamente.
                            </p>
                        </div>
                    </div>
                </div>

                <div class="pt-3 border-t border-border/70 flex items-center gap-2 text-xs text-muted-foreground">
                    <ShieldCheck class="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                        Espaço temporário exclusivo da sua conta. Para guardar arquivos definitivamente, utilize o Google Drive.
                    </span>
                </div>
            </div>
        </Card>

        <!-- Modal de Confirmacao de Substituicao -->
        <Modal
            v-model="modalSubstituirAberto"
            title="Substituir backup atual?"
            description="Cada aluno pode manter apenas 1 backup ativo por vez."
            size="sm"
        >
            <div v-if="backup" class="space-y-3 text-xs sm:text-sm">
                <div class="rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 space-y-1.5">
                    <p class="font-semibold text-amber-700 dark:text-amber-400 flex items-center gap-1.5 text-xs uppercase tracking-wider">
                        <AlertTriangle class="w-4 h-4 shrink-0" />
                        <span>O backup abaixo será apagado</span>
                    </p>
                    <p class="font-medium text-foreground break-all">
                        {{ backup.nome_download }}
                    </p>
                    <p class="text-xs text-muted-foreground tabular-nums">
                        Salvo em {{ formatarDataHora(backup.atualizado_em) }} · {{ formatarTamanhoBytes(backup.tamanho_bytes) }}
                    </p>
                </div>

                <p class="text-xs text-muted-foreground leading-relaxed">
                    Os {{ arquivosSelecionados.length }}
                    {{ arquivosSelecionados.length === 1 ? 'novo arquivo selecionado será' : 'novos arquivos selecionados serão' }}
                    compactados e salvos no lugar dele.
                </p>
            </div>

            <template #footer>
                <Button
                    type="button"
                    variant="ghost"
                    :disabled="salvando"
                    @click="modalSubstituirAberto = false"
                >
                    Cancelar
                </Button>
                <Button
                    type="button"
                    variant="default"
                    :disabled="salvando"
                    @click="executarEnvioBackup"
                >
                    <RefreshCw class="w-4 h-4 mr-1.5" />
                    Confirmar Substituição
                </Button>
            </template>
        </Modal>

        <!-- Modal de Confirmacao de Exclusao -->
        <Modal
            v-model="modalExcluirAberto"
            title="Excluir backup atual?"
            description="Esta ação remove o arquivo permanentemente do sistema."
            size="sm"
        >
            <div v-if="backup" class="space-y-3 text-xs sm:text-sm">
                <div class="rounded-lg border border-red-500/20 bg-red-500/10 p-3 space-y-1">
                    <p class="font-semibold text-foreground break-all">
                        {{ backup.nome_download }}
                    </p>
                    <p class="text-xs text-muted-foreground tabular-nums">
                        {{ formatarTamanhoBytes(backup.tamanho_bytes) }} · Salvo em {{ formatarDataHora(backup.atualizado_em) }}
                    </p>
                </div>
            </div>

            <template #footer>
                <Button
                    type="button"
                    variant="ghost"
                    :disabled="excluindo"
                    @click="modalExcluirAberto = false"
                >
                    Cancelar
                </Button>
                <Button
                    type="button"
                    variant="destructive"
                    :disabled="excluindo"
                    @click="confirmarExclusaoBackup"
                >
                    <Loader2 v-if="excluindo" class="w-4 h-4 mr-1.5 animate-spin" />
                    <Trash2 v-else class="w-4 h-4 mr-1.5" />
                    {{ excluindo ? 'Excluindo...' : 'Confirmar Exclusão' }}
                </Button>
            </template>
        </Modal>
    </div>
</template>