<script setup>
    import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
    import { useRouter } from 'vue-router';
    import { supabase } from '@/lib/supabase';
    import {
        Search,
        ChevronRight,
        MoreVertical,
        UserPlus,
        UserPen,
        CopyPlus,
        Trash2
    } from '@lucide/vue';
    import { toast } from '@/composables/useToast';
    import { formatarNome } from '@/utils/formatters';

    import Button from '@/components/ui/Button.vue';
    import Card from '@/components/ui/Card.vue';
    import Dropdown from '@/components/ui/Dropdown.vue';
    import Input from '@/components/ui/Input.vue';
    import Badge from '@/components/ui/Badge.vue';
    import Avatar from '@/components/ui/Avatar.vue';
    import Pagination from '@/components/ui/Pagination.vue';
    import Skeleton from '@/components/ui/Skeleton.vue';

    import SublistaMatriculas from '../components/SublistaMatriculas.vue';
    import ModalExcluirAluno from '../components/ModalExcluirAluno.vue';

    const ITENS_POR_PAGINA = 20;

    const router = useRouter();

    // Estados
    const alunos = ref([]);
    const tipoUsuario = ref(null);
    const carregando = ref(true);
    const termoPesquisa = ref('');
    const termoPesquisaDebounced = ref('');
    const filtroStatus = ref('todos');
    const paginaAtual = ref(1);
    const linhaExpandida = ref(null);
    const modalExclusaoAberto = ref(false);
    const alunoParaExcluir = ref(null);

    let realtimeChannel = null;
    let buscaTimer = null;
    let realtimeTimer = null;

    // Debounce na busca textual para evitar reprocessamento a cada tecla
    watch(termoPesquisa, (novoValor) => {
        clearTimeout(buscaTimer);
        buscaTimer = setTimeout(() => {
            termoPesquisaDebounced.value = novoValor;
            paginaAtual.value = 1;
            linhaExpandida.value = null;
        }, 150);
    });

    // Retorna para a primeira pagina ao alternar o filtro de status
    watch(filtroStatus, () => {
        paginaAtual.value = 1;
        linhaExpandida.value = null;
    });

    // Fecha a linha expandida ao navegar entre paginas
    watch(paginaAtual, () => {
        linhaExpandida.value = null;
    });

    // Contadores de status
    const contadores = computed(() => {
        let ativos = 0;
        let inativos = 0;

        alunos.value.forEach(aluno => {
            if (aluno.ativo) ativos++;
            else inativos++;
        });

        return {
            todos: alunos.value.length,
            ativos,
            inativos
        };
    });

    const temFiltrosAtivos = computed(() => {
        return Boolean(termoPesquisa.value.trim() || filtroStatus.value !== 'todos');
    });

    const limparFiltros = () => {
        clearTimeout(buscaTimer);
        termoPesquisa.value = '';
        termoPesquisaDebounced.value = '';
        filtroStatus.value = 'todos';
        paginaAtual.value = 1;
        linhaExpandida.value = null;
    };

    // Navegacao e acoes da interface
    const irParaCadastrarAluno = () => {
        if (!tipoUsuario.value) return;
        router.push(`/${tipoUsuario.value}/cadastrar-aluno`);
    };

    const irParaNovaMatricula = (aluno) => {
        router.push(`/${tipoUsuario.value}/nova-matricula/${aluno.id}`);
    };

    const toggleLinha = (id) => {
        linhaExpandida.value = linhaExpandida.value === id ? null : id;
    };

    const abrirModalEdicaoAluno = (aluno) => {
        router.push(`/${tipoUsuario.value}/editar-aluno/${aluno.id}`);
    };

    const abrirModalEdicaoMatricula = (matricula, idDoAluno) => {
        router.push(`/${tipoUsuario.value}/editar-aluno/${idDoAluno}?matricula=${matricula.id}`);
    };

    const abrirModalExclusao = (aluno) => {
        alunoParaExcluir.value = aluno;
        modalExclusaoAberto.value = true;
    };

    const removerAlunoDaLista = (idExcluido) => {
        alunos.value = alunos.value.filter(aluno => aluno.id !== idExcluido);
        if (linhaExpandida.value === idExcluido) {
            linhaExpandida.value = null;
        }
    };

    const formatarQuantidadeMatriculas = (matriculas) => {
        const total = Array.isArray(matriculas) ? matriculas.length : 0;
        if (total === 0) return 'Sem matrículas';
        return total === 1 ? '1 matrícula' : `${total} matrículas`;
    };

    // Busca de dados
    const buscarAlunos = async (silencioso = false) => {
        if (!silencioso) carregando.value = true;

        try {
            const { data, error } = await supabase
                .from('aluno')
                .select(`
                    id, nome, codigo, ativo,
                    matricula (
                        id, situacao, data_inicio, data_fim, data_conclusao,
                        curso (nome)
                    )
                `)
                .order('nome');

            if (error) throw error;
            alunos.value = data || [];
        } catch (err) {
            console.error('Erro ao buscar alunos:', err);
            toast.error('Erro', 'Não foi possível carregar a lista de alunos.');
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

    // Filtro combinado por status e busca textual (nome ou codigo)
    const alunosFiltrados = computed(() => {
        const termo = termoPesquisaDebounced.value.toLowerCase().trim();

        return alunos.value.filter(aluno => {
            if (filtroStatus.value === 'ativos' && !aluno.ativo) return false;
            if (filtroStatus.value === 'inativos' && aluno.ativo) return false;

            if (!termo) return true;

            const nome = (aluno.nome || '').toLowerCase();
            const codigo = (aluno.codigo || '').toLowerCase();
            return nome.includes(termo) || codigo.includes(termo);
        });
    });

    // Fatia da pagina atual (20 alunos por pagina)
    const alunosPaginados = computed(() => {
        const inicio = (paginaAtual.value - 1) * ITENS_POR_PAGINA;
        return alunosFiltrados.value.slice(inicio, inicio + ITENS_POR_PAGINA);
    });

    // Ciclo de vida e Realtime
    onMounted(() => {
        const sessionUsuario = sessionStorage.getItem('tipo_usuario');
        if (sessionUsuario !== null) {
            tipoUsuario.value = sessionUsuario;
        }

        buscarAlunos();

        realtimeChannel = supabase
            .channel('controle_geral_changes')
            .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'aluno' }, agendarAtualizacaoRealtime)
            .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'aluno' }, agendarAtualizacaoRealtime)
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
        <!-- Cabecalho Limpo da Pagina -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="space-y-1 min-w-0">
                <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                    Controle de Alunos
                </h1>
                <p class="text-xs sm:text-sm text-muted-foreground">
                    Consulte cadastros, expanda o histórico de matrículas e gerencie acessos dos alunos.
                </p>
            </div>

            <Button
                variant="default"
                size="sm"
                class="h-9 self-start sm:self-auto shrink-0"
                @click="irParaCadastrarAluno"
            >
                <UserPlus class="w-4 h-4 mr-1.5" />
                Cadastrar Aluno
            </Button>
        </div>

        <!-- Card Unico: Filtros, Busca e Lista Expansivel -->
        <Card class="min-h-[60dvh] flex flex-col overflow-hidden">
            <!-- Barra Superior Integrada -->
            <div class="p-4 border-b border-border flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div class="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                        size="sm"
                        class="h-9 px-3 text-xs whitespace-nowrap"
                        :variant="filtroStatus === 'todos' ? 'default' : 'outline'"
                        @click="filtroStatus = 'todos'"
                    >
                        Todos ({{ contadores.todos }})
                    </Button>
                    <Button
                        size="sm"
                        class="h-9 px-3 text-xs whitespace-nowrap"
                        :variant="filtroStatus === 'ativos' ? 'default' : 'outline'"
                        @click="filtroStatus = 'ativos'"
                    >
                        Ativos ({{ contadores.ativos }})
                    </Button>
                    <Button
                        size="sm"
                        class="h-9 px-3 text-xs whitespace-nowrap"
                        :variant="filtroStatus === 'inativos' ? 'default' : 'outline'"
                        @click="filtroStatus = 'inativos'"
                    >
                        Inativos ({{ contadores.inativos }})
                    </Button>
                </div>

                <div class="relative w-full lg:max-w-xs">
                    <Search class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                    <Input
                        v-model="termoPesquisa"
                        placeholder="Buscar por nome ou código..."
                        class="pl-9 h-9 text-sm"
                    />
                </div>
            </div>

            <div v-if="carregando" class="flex-1 divide-y divide-border" aria-busy="true" aria-label="Carregando dados dos alunos">
                <div v-for="i in 6" :key="i" class="flex items-center justify-between gap-4 px-4 py-3.5">
                    <div class="flex items-center gap-3 flex-1 min-w-0">
                        <Skeleton class="h-5 w-5 rounded shrink-0" />
                        <Skeleton class="h-10 w-10 rounded-full shrink-0" />
                        <div class="space-y-2 flex-1 max-w-xs">
                            <Skeleton class="h-4 w-44" />
                            <Skeleton class="h-3 w-28 md:hidden" />
                        </div>
                    </div>
                    <Skeleton class="hidden md:block h-4 w-24" />
                    <Skeleton class="hidden md:block h-4 w-20" />
                    <Skeleton class="hidden md:block h-6 w-16 rounded-full" />
                    <Skeleton class="h-8 w-8 rounded-md shrink-0" />
                </div>
            </div>

            <div
                v-else-if="alunosFiltrados.length === 0"
                class="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-2 text-muted-foreground"
            >
                <p class="text-sm font-medium text-foreground">
                    {{ temFiltrosAtivos ? 'Nenhum aluno encontrado para os filtros aplicados.' : 'Nenhum aluno cadastrado.' }}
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
                    <div class="w-5 shrink-0"></div>
                    <div class="flex-1 min-w-0">Identificação do Aluno</div>
                    <div class="w-36 text-center shrink-0">Matrículas</div>
                    <div class="w-32 text-center shrink-0">Código</div>
                    <div class="w-28 text-center shrink-0">Status</div>
                    <div class="w-16 text-center shrink-0">Ações</div>
                </div>

                <!-- Linhas de Alunos (20 por pagina) -->
                <div class="flex-1">
                    <div
                        v-for="aluno in alunosPaginados"
                        :key="aluno.id"
                        class="border-b border-border last:border-0 flex flex-col transition-colors"
                        :class="{ 'bg-muted/35': linhaExpandida === aluno.id }"
                    >
                        <!-- Linha Principal -->
                        <div
                            class="flex items-center justify-between gap-3 md:gap-4 px-3 py-3 md:px-4 md:py-3.5 cursor-pointer hover:bg-muted/50 transition-colors"
                            @click="toggleLinha(aluno.id)"
                        >
                            <div class="flex items-center gap-2.5 md:gap-3 flex-1 min-w-0">
                                <div
                                    class="text-muted-foreground transition-transform duration-200 ease-in-out shrink-0"
                                    :class="{ 'rotate-90 text-primary': linhaExpandida === aluno.id }"
                                >
                                    <ChevronRight class="w-5 h-5" />
                                </div>

                                <Avatar :name="aluno.nome" class="w-9 h-9 md:w-10 md:h-10 shrink-0" />

                                <div class="flex flex-col min-w-0">
                                    <span class="font-bold text-sm md:text-base text-foreground leading-tight truncate">
                                        {{ formatarNome(aluno.nome) }}
                                    </span>

                                    <div class="md:hidden flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-xs text-muted-foreground">
                                        <span class="font-mono tabular-nums">#{{ aluno.codigo }}</span>
                                        <span>·</span>
                                        <span class="tabular-nums">{{ formatarQuantidadeMatriculas(aluno.matricula) }}</span>
                                        <span>·</span>
                                        <span
                                            class="font-medium"
                                            :class="aluno.ativo ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'"
                                        >
                                            {{ aluno.ativo ? 'Ativo' : 'Inativo' }}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div class="hidden md:flex w-36 justify-center shrink-0">
                                <span
                                    class="text-xs font-medium tabular-nums"
                                    :class="aluno.matricula?.length ? 'text-foreground' : 'text-muted-foreground'"
                                >
                                    {{ formatarQuantidadeMatriculas(aluno.matricula) }}
                                </span>
                            </div>

                            <div class="hidden md:block w-32 text-center text-sm font-mono text-muted-foreground tabular-nums shrink-0">
                                {{ aluno.codigo }}
                            </div>

                            <div class="hidden md:flex w-28 justify-center shrink-0">
                                <Badge :variant="aluno.ativo ? 'success' : 'secondary'">
                                    {{ aluno.ativo ? 'Ativo' : 'Inativo' }}
                                </Badge>
                            </div>

                            <!-- Menu Dropdown -->
                            <div class="w-auto md:w-16 flex justify-end md:justify-center shrink-0" @click.stop>
                                <Dropdown>
                                    <template #trigger>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            aria-label="Mais ações"
                                            title="Mais ações"
                                            class="bg-background border-border text-foreground hover:bg-muted px-2 rounded-md transition-colors shadow-sm"
                                        >
                                            <MoreVertical class="w-4 h-4" />
                                        </Button>
                                    </template>
                                    <template #content>
                                        <button
                                            @click="abrirModalEdicaoAluno(aluno)"
                                            class="w-full flex items-center gap-2 px-4 py-2 text-sm text-foreground hover:bg-muted transition-colors cursor-pointer"
                                        >
                                            <UserPen class="w-4 h-4" />
                                            Editar Aluno
                                        </button>
                                        <button
                                            @click="irParaNovaMatricula(aluno)"
                                            class="w-full flex items-center gap-2 px-4 py-2 text-sm text-foreground hover:bg-muted transition-colors cursor-pointer"
                                        >
                                            <CopyPlus class="w-4 h-4" />
                                            Nova Matrícula
                                        </button>
                                        <hr class="my-1 border-border" />
                                        <button
                                            @click="abrirModalExclusao(aluno)"
                                            class="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                                        >
                                            <Trash2 class="w-4 h-4" />
                                            Excluir Aluno
                                        </button>
                                    </template>
                                </Dropdown>
                            </div>
                        </div>

                        <!-- Sublista Expansivel montada sob demanda -->
                        <div v-if="linhaExpandida === aluno.id">
                            <SublistaMatriculas
                                :matriculas="aluno.matricula"
                                @ver-detalhes="(mat) => abrirModalEdicaoMatricula(mat, aluno.id)"
                            />
                        </div>
                    </div>
                </div>

                <!-- Rodape de Paginacao -->
                <Pagination
                    v-model="paginaAtual"
                    :total-items="alunosFiltrados.length"
                    :items-per-page="ITENS_POR_PAGINA"
                />
            </div>
        </Card>

        <!-- Modal de Exclusao Auditada -->
        <ModalExcluirAluno
            v-model="modalExclusaoAberto"
            :aluno="alunoParaExcluir"
            @excluido="removerAlunoDaLista"
        />
    </div>
</template>