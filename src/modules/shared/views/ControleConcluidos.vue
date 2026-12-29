<script setup>
    import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
    import { supabase } from '@/lib/supabase';
    import {
        Search,
        MoreVertical,
        Clock,
        XCircle,
        PauseCircle,
        FileText,
        ExternalLink
    } from '@lucide/vue';
    import { toast } from '@/composables/useToast';
    import { formatarDataBR } from '@/utils/dateHelpers';
    import { formatarNome, capitalizar } from '@/utils/formatters';

    import Button from '@/components/ui/Button.vue';
    import Card from '@/components/ui/Card.vue';
    import Dropdown from '@/components/ui/Dropdown.vue';
    import Input from '@/components/ui/Input.vue';
    import Avatar from '@/components/ui/Avatar.vue';
    import Pagination from '@/components/ui/Pagination.vue';
    import Skeleton from '@/components/ui/Skeleton.vue';
    import SeletorStatusCertificado from '@/modules/shared/components/SeletorStatusCertificado.vue';
    import concluidosPdf from '@/assets/pdf/concluidos.pdf';

    const ITENS_POR_PAGINA = 20;

    // Estados
    const alunos = ref([]);
    const carregando = ref(true);
    const termoPesquisa = ref('');
    const termoPesquisaDebounced = ref('');
    const filtroCertificado = ref('todos');
    const paginaAtual = ref(1);
    let realtimeChannel = null;
    let buscaTimer = null;
    let realtimeTimer = null;

    watch(termoPesquisa, (novoValor) => {
        clearTimeout(buscaTimer);
        buscaTimer = setTimeout(() => {
            termoPesquisaDebounced.value = novoValor;
            paginaAtual.value = 1;
        }, 150);
    });

    watch(filtroCertificado, () => {
        paginaAtual.value = 1;
    });

    // Normaliza as matriculas concluidas preservando a ordenacao alfabetica dos alunos
    const matriculasConcluidas = computed(() => {
        const lista = [];

        alunos.value.forEach(aluno => {
            const matriculas = Array.isArray(aluno.matricula) ? aluno.matricula : [];
            matriculas.forEach(mat => {
                lista.push({
                    id: mat.id,
                    aluno,
                    cursoNome: mat.curso?.nome || 'Curso Desconhecido',
                    dataConclusao: mat.data_conclusao,
                    situacaoCertificado: (mat.situacao_certificado || 'nao_solicitado').toLowerCase()
                });
            });
        });

        return lista;
    });

    // Contadores por status do certificado
    const contadores = computed(() => {
        const base = {
            todos: matriculasConcluidas.value.length,
            nao_solicitado: 0,
            pendente: 0,
            emitido: 0,
            entregue: 0
        };

        matriculasConcluidas.value.forEach(item => {
            if (base[item.situacaoCertificado] !== undefined) {
                base[item.situacaoCertificado]++;
            } else {
                base.nao_solicitado++;
            }
        });

        return base;
    });

    const opcoesFiltroCertificado = computed(() => [
        { valor: 'todos', label: 'Todos', total: contadores.value.todos },
        { valor: 'nao_solicitado', label: 'Não Solicitado', total: contadores.value.nao_solicitado },
        { valor: 'pendente', label: 'Pendente', total: contadores.value.pendente },
        { valor: 'emitido', label: 'Emitido', total: contadores.value.emitido },
        { valor: 'entregue', label: 'Entregue', total: contadores.value.entregue }
    ]);

    const temFiltrosAtivos = computed(() => {
        return Boolean(termoPesquisa.value.trim() || filtroCertificado.value !== 'todos');
    });

    const limparFiltros = () => {
        clearTimeout(buscaTimer);
        termoPesquisa.value = '';
        termoPesquisaDebounced.value = '';
        filtroCertificado.value = 'todos';
        paginaAtual.value = 1;
    };

    // Filtro combinado por status do certificado e busca textual
    const itensFiltrados = computed(() => {
        const termo = termoPesquisaDebounced.value.toLowerCase().trim();

        return matriculasConcluidas.value.filter(item => {
            if (
                filtroCertificado.value !== 'todos' &&
                item.situacaoCertificado !== filtroCertificado.value
            ) {
                return false;
            }

            if (!termo) return true;

            const nome = (item.aluno?.nome || '').toLowerCase();
            const codigo = (item.aluno?.codigo || '').toLowerCase();
            const curso = (item.cursoNome || '').toLowerCase();

            return nome.includes(termo) || codigo.includes(termo) || curso.includes(termo);
        });
    });

    const itensPaginados = computed(() => {
        const inicio = (paginaAtual.value - 1) * ITENS_POR_PAGINA;
        return itensFiltrados.value.slice(inicio, inicio + ITENS_POR_PAGINA);
    });

    // Altera situacao da matricula (remove dos concluidos)
    const atualizarSituacao = async (matriculaId, novaSituacao) => {
        try {
            const { error } = await supabase
                .from('matricula')
                .update({ situacao: novaSituacao, atualizado_em: new Date().toISOString() })
                .eq('id', matriculaId);

            if (error) throw error;
            toast.success('Sucesso', `Ação realizada. Matrícula: ${capitalizar(novaSituacao)}!`);
            buscarAlunos(true);
        } catch (err) {
            console.error('Erro ao atualizar situação:', err);
            toast.error('Erro', 'Não foi possível alterar a situação.');
        }
    };

    // Altera status do certificado
    const atualizarCertificado = async (matriculaId, novoStatus) => {
        try {
            const { error } = await supabase
                .from('matricula')
                .update({ situacao_certificado: novoStatus, atualizado_em: new Date().toISOString() })
                .eq('id', matriculaId);

            if (error) throw error;
            toast.success('Sucesso', 'Status do certificado atualizado!');
            buscarAlunos(true);
        } catch (err) {
            console.error('Erro ao atualizar certificado:', err);
            toast.error('Erro', 'Não foi possível atualizar o certificado.');
        }
    };

    // Busca alunos com matriculas concluidas
    const buscarAlunos = async (silencioso = false) => {
        if (!silencioso) carregando.value = true;

        try {
            const { data, error } = await supabase
                .from('aluno')
                .select(`
                    id, nome, codigo,
                    matricula!inner (
                        id, situacao, situacao_certificado, data_conclusao,
                        curso (nome)
                    )
                `)
                .eq('matricula.situacao', 'concluido')
                .order('nome');

            if (error) throw error;
            alunos.value = data || [];
        } catch (err) {
            console.error('Erro ao buscar alunos concluídos:', err);
            toast.error('Erro', 'Não foi possível carregar a lista.');
        } finally {
            if (!silencioso) carregando.value = false;
        }
    };

    const agendarAtualizacaoRealtime = () => {
        clearTimeout(realtimeTimer);
        realtimeTimer = setTimeout(() => {
            buscarAlunos(true);
        }, 300);
    };

    // Ciclo de vida e Realtime
    onMounted(() => {
        buscarAlunos();

        realtimeChannel = supabase
            .channel('controle_concluidos_changes')
            .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'aluno' }, agendarAtualizacaoRealtime)
            .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'matricula' }, agendarAtualizacaoRealtime)
            .subscribe();
    });

    onUnmounted(() => {
        clearTimeout(buscaTimer);
        clearTimeout(realtimeTimer);
        if (realtimeChannel) supabase.removeChannel(realtimeChannel);
    });
</script>

<template>
    <div class="w-full space-y-5 pb-12">
        <!-- Cabecalho Limpo da Pagina com Acesso ao PDF Antigo -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="space-y-1 min-w-0">
                <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                    Controle de Concluídos
                </h1>
                <p class="text-xs sm:text-sm text-muted-foreground">
                    Acompanhe matrículas concluídas e gerencie a emissão e entrega de certificados.
                </p>
            </div>

            <a
                :href="concluidosPdf"
                target="_blank"
                rel="noopener noreferrer"
                title="Abrir tabela de concluídos do sistema antigo (rps-tsi) em nova aba"
                class="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-md border border-border bg-background text-xs sm:text-sm font-medium text-foreground hover:bg-muted transition-colors shadow-xs self-start sm:self-auto shrink-0"
            >
                <FileText class="w-4 h-4 text-muted-foreground shrink-0" />
                <span>Tabela antiga (rps-tsi)</span>
                <ExternalLink class="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            </a>
        </div>

        <!-- Card Unico: Filtros de Certificado, Busca e Lista -->
        <Card class="min-h-[60dvh] flex flex-col overflow-hidden">
            <!-- Barra Superior Integrada -->
            <div class="p-4 border-b border-border flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-3">
                <div class="flex items-center gap-1.5 overflow-x-auto pb-1 2xl:pb-0">
                    <Button
                        v-for="opcao in opcoesFiltroCertificado"
                        :key="opcao.valor"
                        size="sm"
                        class="h-9 px-3 text-xs whitespace-nowrap shrink-0 tabular-nums"
                        :variant="filtroCertificado === opcao.valor ? 'default' : 'outline'"
                        @click="filtroCertificado = opcao.valor"
                    >
                        {{ opcao.label }} ({{ opcao.total }})
                    </Button>
                </div>

                <div class="relative w-full 2xl:max-w-xs shrink-0">
                    <Search class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                    <Input
                        v-model="termoPesquisa"
                        placeholder="Buscar por nome, código ou curso..."
                        class="pl-9 h-9 text-sm"
                    />
                </div>
            </div>

            <div v-if="carregando" class="flex-1 divide-y divide-border" aria-busy="true" aria-label="Carregando alunos concluídos">
                <div v-for="i in 6" :key="i" class="flex items-center justify-between gap-4 px-4 py-3.5">
                    <div class="flex items-center gap-3 flex-1 min-w-0">
                        <Skeleton class="h-10 w-10 rounded-full shrink-0" />
                        <div class="space-y-2 flex-1 max-w-xs">
                            <Skeleton class="h-4 w-44" />
                            <Skeleton class="h-3 w-32" />
                        </div>
                    </div>
                    <Skeleton class="hidden md:block h-4 w-24" />
                    <Skeleton class="hidden md:block h-8 w-32 rounded-md" />
                    <Skeleton class="h-8 w-8 rounded-md shrink-0" />
                </div>
            </div>

            <div
                v-else-if="itensFiltrados.length === 0"
                class="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-2 text-muted-foreground"
            >
                <p class="text-sm font-medium text-foreground">
                    {{
                        temFiltrosAtivos
                            ? 'Nenhum aluno concluído encontrado para os filtros aplicados.'
                            : 'Nenhum aluno concluído encontrado.'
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

            <div v-else class="flex flex-col flex-1">
                <!-- Cabecalho Desktop -->
                <div class="hidden md:flex items-center gap-4 px-4 py-3 border-b border-border bg-muted/50 text-xs font-semibold text-muted-foreground">
                    <div class="flex-1 min-w-0">Identificação do Aluno</div>
                    <div class="w-32 text-center shrink-0">Conclusão</div>
                    <div class="w-40 text-center shrink-0">Certificado</div>
                    <div class="w-16 text-center shrink-0">Ações</div>
                </div>

                <!-- Linhas paginadas -->
                <div class="flex-1 divide-y divide-border">
                    <div
                        v-for="item in itensPaginados"
                        :key="item.id"
                        class="flex items-start md:items-center justify-between gap-3 md:gap-4 px-3 py-3 md:px-4 md:py-3.5 hover:bg-muted/50 transition-colors"
                    >
                        <!-- Identificacao (Esquerda) -->
                        <div class="flex items-start md:items-center gap-2.5 md:gap-3 flex-1 min-w-0">
                            <Avatar :name="item.aluno.nome" class="w-9 h-9 md:w-10 md:h-10 shrink-0 mt-0.5 md:mt-0" />

                            <div class="flex flex-col min-w-0 flex-1">
                                <span class="font-bold text-sm md:text-base text-foreground leading-tight truncate">
                                    {{ formatarNome(item.aluno.nome) }}
                                </span>

                                <span class="hidden md:block text-xs text-muted-foreground truncate mt-0.5">
                                    {{ item.cursoNome }}
                                </span>

                                <span class="md:hidden text-xs text-muted-foreground truncate mt-0.5 tabular-nums">
                                    {{ item.cursoNome }} · {{ formatarDataBR(item.dataConclusao) }}
                                </span>

                                <!-- Seletor de Certificado no Mobile -->
                                <div class="md:hidden mt-2">
                                    <SeletorStatusCertificado
                                        :status="item.situacaoCertificado"
                                        @alterar="(novoStatus) => atualizarCertificado(item.id, novoStatus)"
                                    />
                                </div>
                            </div>
                        </div>

                        <!-- Dados e Acoes (Direita) -->
                        <div class="flex items-center gap-2 md:gap-4 shrink-0">
                            <div class="hidden md:block w-32 text-center text-sm text-muted-foreground tabular-nums">
                                {{ formatarDataBR(item.dataConclusao) }}
                            </div>

                            <!-- Seletor de Certificado no Desktop -->
                            <div class="hidden md:flex w-40 justify-center">
                                <SeletorStatusCertificado
                                    :status="item.situacaoCertificado"
                                    @alterar="(novoStatus) => atualizarCertificado(item.id, novoStatus)"
                                />
                            </div>

                            <!-- Menu de Acoes -->
                            <div class="w-auto md:w-16 flex justify-end md:justify-center">
                                <Dropdown>
                                    <template #trigger>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            aria-label="Mais ações"
                                            title="Mais ações"
                                            class="bg-background border border-border text-foreground hover:bg-muted px-2 rounded-md transition-colors shadow-sm"
                                        >
                                            <MoreVertical class="w-4 h-4" />
                                        </Button>
                                    </template>
                                    <template #content>
                                        <div class="px-3 py-2 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider bg-muted/50 border-b border-border">
                                            Reverter Conclusão
                                        </div>
                                        <button
                                            @click="atualizarSituacao(item.id, 'cursando')"
                                            class="w-full flex items-center gap-2 px-4 py-2 text-sm text-amber-700 dark:text-amber-400 hover:bg-amber-500/10 transition-colors cursor-pointer"
                                        >
                                            <Clock class="w-4 h-4" /> Voltar para Cursando
                                        </button>
                                        <button
                                            @click="atualizarSituacao(item.id, 'trancado')"
                                            class="w-full flex items-center gap-2 px-4 py-2 text-sm text-foreground hover:bg-muted transition-colors cursor-pointer"
                                        >
                                            <PauseCircle class="w-4 h-4" /> Marcar como Trancado
                                        </button>
                                        <hr class="my-1 border-border" />
                                        <button
                                            @click="atualizarSituacao(item.id, 'cancelado')"
                                            class="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                                        >
                                            <XCircle class="w-4 h-4" /> Cancelar Matrícula
                                        </button>
                                    </template>
                                </Dropdown>
                            </div>
                        </div>
                    </div>
                </div>

                <Pagination
                    v-model="paginaAtual"
                    :total-items="itensFiltrados.length"
                    :items-per-page="ITENS_POR_PAGINA"
                />
            </div>
        </Card>
    </div>
</template>