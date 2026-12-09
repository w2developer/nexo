<script setup>
    import { ref, computed, onMounted, onUnmounted } from 'vue';
    import { useRouter } from 'vue-router';
    import {
        Search,
        Clock,
        Handshake,
        CheckCircle2,
        XCircle,
        RotateCcw
    } from '@lucide/vue';
    import { supabase } from '@/lib/supabase';
    import { toast } from '@/composables/useToast';

    import Card from '@/components/ui/Card.vue';
    import CardContent from '@/components/ui/CardContent.vue';
    import Button from '@/components/ui/Button.vue';
    import Input from '@/components/ui/Input.vue';
    import Select from '@/components/ui/Select.vue';

    import TabelaRematricula from '../components/TabelaRematricula.vue';
    import ModalRematricula from '../components/ModalRematricula.vue';

    const router = useRouter();

    const filasBrutas = ref([]);
    const carregando = ref(true);
    const tipoUsuario = ref('secretaria');

    // Filtros
    const statusFiltro = ref('todos');
    const origemFiltro = ref('todas');
    const termoPesquisa = ref('');

    const opcoesOrigem = [
        { value: 'todas', label: 'Todos os critérios' },
        { value: 'vencido', label: 'Prazo vencido' },
        { value: 'a_vencer', label: 'A vencer (≤ 30 dias)' },
        { value: 'concluido', label: '100% Concluídos' }
    ];

    // Modal
    const modalAberto = ref(false);
    const itemSelecionado = ref(null);

    // Consulta direto da View do PostgreSQL
    const carregarDados = async (silencioso = false) => {
        if (!silencioso) carregando.value = true;

        try {
            const { data, error } = await supabase
                .from('vw_fila_rematricula')
                .select('*');

            if (error) throw error;
            filasBrutas.value = data || [];
        } catch (err) {
            console.error('Erro ao carregar fila de rematrícula:', err);
            toast.error('Erro', 'Não foi possível carregar a fila de rematrículas.');
        } finally {
            if (!silencioso) carregando.value = false;
        }
    };

    // Formata os registros vindos da View para exibicao
    const qualificados = computed(() => {
        return filasBrutas.value.map(row => {
            let motivoQualificacao = '100% Concluído';
            let resumoCurso = `Último concluído: ${row.curso_gatilho_nome}`;
            let vencido = false;

            if (row.origem === 'reta_final') {
                const dias = row.dias_restantes;
                const diasAbs = Math.abs(dias);
                vencido = dias < 0;
                motivoQualificacao = dias < 0
                    ? `Vencido há ${diasAbs} ${diasAbs === 1 ? 'dia' : 'dias'}`
                    : dias === 0
                        ? 'Termina hoje'
                        : `Faltam ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
                resumoCurso = `Terminando: ${row.curso_gatilho_nome}`;
            }

            return {
                aluno: {
                    id: row.aluno_id,
                    nome: row.aluno_nome,
                    codigo: row.aluno_codigo
                },
                matriculaGatilhoId: row.matricula_gatilho_id,
                cursoGatilhoNome: row.curso_gatilho_nome,
                origem: row.origem,
                vencido,
                motivoQualificacao,
                resumoCurso,
                status: row.status,
                usuario_nome: row.usuario_nome,
                observacao: row.observacao,
                historico: row.historico || [],
                atualizado_em: row.atualizado_em
            };
        });
    });

    // Contadores para os KPIs
    const contadores = computed(() => {
        const base = {
            pendente: 0,
            em_negociacao: 0,
            rematriculado: 0,
            nao_rematriculado: 0
        };
        qualificados.value.forEach(item => {
            if (base[item.status] !== undefined) base[item.status]++;
        });
        return base;
    });

    const alternarStatusFiltro = (status) => {
        statusFiltro.value = statusFiltro.value === status ? 'todos' : status;
    };

    const cabecalhoFila = computed(() => {
        const mapas = {
            todos: {
                titulo: 'Todos os Qualificados',
                subtitulo: 'Alunos em reta final, vencidos ou concluídos aptos para renovação',
                total: qualificados.value.length
            },
            pendente: {
                titulo: 'Rematrículas Pendentes',
                subtitulo: 'Alunos aguardando primeiro contato ou abordagem comercial',
                total: contadores.value.pendente
            },
            em_negociacao: {
                titulo: 'Em Negociação',
                subtitulo: 'Atendimentos iniciados com proposta ou retorno em andamento',
                total: contadores.value.em_negociacao
            },
            rematriculado: {
                titulo: 'Rematriculados',
                subtitulo: 'Alunos com renovação confirmada',
                total: contadores.value.rematriculado
            },
            nao_rematriculado: {
                titulo: 'Não Rematriculados',
                subtitulo: 'Alunos que optaram por não renovar neste momento',
                total: contadores.value.nao_rematriculado
            }
        };

        return mapas[statusFiltro.value] || mapas.todos;
    });

    const temFiltrosAtivos = computed(() => {
        return Boolean(
            statusFiltro.value !== 'todos' ||
            origemFiltro.value !== 'todas' ||
            termoPesquisa.value.trim()
        );
    });

    const limparFiltros = () => {
        statusFiltro.value = 'todos';
        origemFiltro.value = 'todas';
        termoPesquisa.value = '';
    };

    // Filtros combinados
    const itensFiltrados = computed(() => {
        const termo = termoPesquisa.value.toLowerCase().trim();

        return qualificados.value.filter(item => {
            const bateStatus = statusFiltro.value === 'todos' || item.status === statusFiltro.value;

            let bateOrigem = true;
            if (origemFiltro.value === 'vencido') {
                bateOrigem = item.vencido === true;
            } else if (origemFiltro.value === 'a_vencer') {
                bateOrigem = item.origem === 'reta_final' && !item.vencido;
            } else if (origemFiltro.value === 'concluido') {
                bateOrigem = item.origem === 'concluido';
            }

            const bateTexto = !termo ||
                item.aluno.nome.toLowerCase().includes(termo) ||
                item.aluno.codigo.toLowerCase().includes(termo) ||
                item.resumoCurso.toLowerCase().includes(termo);

            return bateStatus && bateOrigem && bateTexto;
        });
    });

    const abrirModalAtendimento = (item) => {
        itemSelecionado.value = item;
        modalAberto.value = true;
    };

    const irParaNovaMatricula = (alunoId) => {
        router.push(`/${tipoUsuario.value}/nova-matricula/${alunoId}`);
    };

    // Atualizacao silenciosa via eventos do Maestro
    const atualizarSilencioso = () => carregarDados(true);

    onMounted(() => {
        const tipoSalvo = sessionStorage.getItem('tipo_usuario');
        if (tipoSalvo) tipoUsuario.value = tipoSalvo;

        carregarDados();

        document.addEventListener('db-update-rematricula', atualizarSilencioso);
        document.addEventListener('db-update-matricula', atualizarSilencioso);
        document.addEventListener('db-update-aluno', atualizarSilencioso);
    });

    onUnmounted(() => {
        document.removeEventListener('db-update-rematricula', atualizarSilencioso);
        document.removeEventListener('db-update-matricula', atualizarSilencioso);
        document.removeEventListener('db-update-aluno', atualizarSilencioso);
    });
</script>

<template>
    <div class="w-full space-y-5 pb-12">
        <!-- Cabecalho Limpo da Pagina -->
        <div class="space-y-1">
            <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Controle de Rematrícula
            </h1>
            <p class="text-xs sm:text-sm text-muted-foreground">
                Selecione um indicador para filtrar a fila comercial ou registre novos atendimentos de renovação.
            </p>
        </div>

        <!-- Cards de Resumo (KPIs) — Seletores Principais de Status -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <Card
                role="button"
                tabindex="0"
                :aria-pressed="statusFiltro === 'pendente'"
                class="cursor-pointer transition-all hover:shadow-md border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                :class="
                    statusFiltro === 'pendente'
                        ? 'border-amber-500 bg-amber-500/5 shadow-sm'
                        : 'border-border/60 hover:border-amber-500/40'
                "
                @click="alternarStatusFiltro('pendente')"
                @keydown.enter="alternarStatusFiltro('pendente')"
                @keydown.space.prevent="alternarStatusFiltro('pendente')"
            >
                <CardContent class="p-3.5 sm:p-4 flex items-center justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Pendentes
                        </p>
                        <p class="text-xl sm:text-2xl font-bold text-foreground mt-1 tabular-nums">
                            {{ contadores.pendente }}
                        </p>
                        <span class="hidden sm:inline text-xs text-amber-600 dark:text-amber-400 font-medium">
                            Aguardando abordagem
                        </span>
                    </div>
                    <div class="p-2.5 sm:p-3 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
                        <Clock class="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                </CardContent>
            </Card>

            <Card
                role="button"
                tabindex="0"
                :aria-pressed="statusFiltro === 'em_negociacao'"
                class="cursor-pointer transition-all hover:shadow-md border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                :class="
                    statusFiltro === 'em_negociacao'
                        ? 'border-violet-500 bg-violet-500/5 shadow-sm'
                        : 'border-border/60 hover:border-violet-500/40'
                "
                @click="alternarStatusFiltro('em_negociacao')"
                @keydown.enter="alternarStatusFiltro('em_negociacao')"
                @keydown.space.prevent="alternarStatusFiltro('em_negociacao')"
            >
                <CardContent class="p-3.5 sm:p-4 flex items-center justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Em Negociação
                        </p>
                        <p class="text-xl sm:text-2xl font-bold text-foreground mt-1 tabular-nums">
                            {{ contadores.em_negociacao }}
                        </p>
                        <span class="hidden sm:inline text-xs text-violet-600 dark:text-violet-400 font-medium">
                            Proposta em andamento
                        </span>
                    </div>
                    <div class="p-2.5 sm:p-3 rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-400 shrink-0">
                        <Handshake class="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                </CardContent>
            </Card>

            <Card
                role="button"
                tabindex="0"
                :aria-pressed="statusFiltro === 'rematriculado'"
                class="cursor-pointer transition-all hover:shadow-md border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                :class="
                    statusFiltro === 'rematriculado'
                        ? 'border-emerald-500 bg-emerald-500/5 shadow-sm'
                        : 'border-border/60 hover:border-emerald-500/40'
                "
                @click="alternarStatusFiltro('rematriculado')"
                @keydown.enter="alternarStatusFiltro('rematriculado')"
                @keydown.space.prevent="alternarStatusFiltro('rematriculado')"
            >
                <CardContent class="p-3.5 sm:p-4 flex items-center justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Rematriculados
                        </p>
                        <p class="text-xl sm:text-2xl font-bold text-foreground mt-1 tabular-nums">
                            {{ contadores.rematriculado }}
                        </p>
                        <span class="hidden sm:inline text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                            Renovações fechadas
                        </span>
                    </div>
                    <div class="p-2.5 sm:p-3 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 shrink-0">
                        <CheckCircle2 class="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                </CardContent>
            </Card>

            <Card
                role="button"
                tabindex="0"
                :aria-pressed="statusFiltro === 'nao_rematriculado'"
                class="cursor-pointer transition-all hover:shadow-md border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                :class="
                    statusFiltro === 'nao_rematriculado'
                        ? 'border-rose-500 bg-rose-500/5 shadow-sm'
                        : 'border-border/60 hover:border-rose-500/40'
                "
                @click="alternarStatusFiltro('nao_rematriculado')"
                @keydown.enter="alternarStatusFiltro('nao_rematriculado')"
                @keydown.space.prevent="alternarStatusFiltro('nao_rematriculado')"
            >
                <CardContent class="p-3.5 sm:p-4 flex items-center justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Não Rematriculados
                        </p>
                        <p class="text-xl sm:text-2xl font-bold text-foreground mt-1 tabular-nums">
                            {{ contadores.nao_rematriculado }}
                        </p>
                        <span class="hidden sm:inline text-xs text-rose-600 dark:text-rose-400 font-medium">
                            Recusaram no momento
                        </span>
                    </div>
                    <div class="p-2.5 sm:p-3 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
                        <XCircle class="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                </CardContent>
            </Card>
        </div>

        <!-- Painel Principal da Fila -->
        <Card class="min-h-[60dvh] flex flex-col overflow-hidden">
            <!-- Barra Contextual e Filtros -->
            <div class="p-4 border-b border-border flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div class="flex flex-wrap items-center gap-3 min-w-0">
                    <div class="min-w-0">
                        <div class="flex items-center gap-2">
                            <h2 class="text-base font-bold text-foreground truncate">
                                {{ cabecalhoFila.titulo }}
                            </h2>
                            <span class="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground tabular-nums">
                                {{ cabecalhoFila.total }}
                            </span>
                        </div>
                        <p class="text-xs text-muted-foreground mt-0.5">
                            {{ cabecalhoFila.subtitulo }}
                        </p>
                    </div>

                    <Button
                        v-if="statusFiltro !== 'todos'"
                        type="button"
                        size="sm"
                        variant="ghost"
                        class="h-8 px-2.5 text-xs text-primary hover:text-primary hover:bg-primary/10 shrink-0"
                        @click="statusFiltro = 'todos'"
                    >
                        <RotateCcw class="w-3.5 h-3.5 mr-1" />
                        Ver todos ({{ qualificados.length }})
                    </Button>
                </div>

                <!-- Busca e Criterio alinhados (h-9) -->
                <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                    <div class="relative flex-1 sm:w-60">
                        <Search class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                        <Input
                            v-model="termoPesquisa"
                            placeholder="Buscar aluno ou curso..."
                            class="pl-9 h-9 text-sm"
                        />
                    </div>

                    <div class="w-full sm:w-48">
                        <Select
                            v-model="origemFiltro"
                            :options="opcoesOrigem"
                            class="h-9 text-sm"
                        />
                    </div>
                </div>
            </div>

            <div v-if="carregando" class="flex-1 flex items-center justify-center p-12 text-sm text-muted-foreground">
                Calculando alunos qualificados para rematrícula...
            </div>

            <div
                v-else-if="itensFiltrados.length === 0"
                class="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-2 text-muted-foreground"
            >
                <p class="text-sm font-medium text-foreground">
                    {{
                        temFiltrosAtivos
                            ? 'Nenhum aluno encontrado para os filtros selecionados.'
                            : 'Nenhum aluno qualificado para rematrícula no momento.'
                    }}
                </p>
                <Button
                    v-if="temFiltrosAtivos"
                    type="button"
                    size="sm"
                    variant="outline"
                    class="mt-1 h-8 text-xs"
                    @click="limparFiltros"
                >
                    Limpar filtros
                </Button>
            </div>

            <CardContent v-else class="p-0 flex-1">
                <TabelaRematricula
                    :itens="itensFiltrados"
                    @atender="abrirModalAtendimento"
                    @nova-matricula="irParaNovaMatricula"
                />
            </CardContent>
        </Card>

        <!-- Modal de Atendimento e Historico -->
        <ModalRematricula
            v-model="modalAberto"
            :item="itemSelecionado"
            :tipo-usuario="tipoUsuario"
            @salvo="carregarDados(true)"
        />
    </div>
</template>