<script setup>
    import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
    import { useRouter, useRoute } from 'vue-router';
    import { supabase } from '@/lib/supabase';
    import {
        AlertTriangle,
        Clock,
        Award,
        Users,
        Search,
        PhoneCall,
        CheckCircle2,
        MessageSquare
    } from '@lucide/vue';
    import { toast } from '@/composables/useToast';
    import { formatarDataBR, getHojeString } from '@/utils/dateHelpers';
    import { formatarNome } from '@/utils/formatters';
    import { usePendencias } from '@/composables/usePendencias';

    import Card from '@/components/ui/Card.vue';
    import CardContent from '@/components/ui/CardContent.vue';
    import Button from '@/components/ui/Button.vue';
    import Avatar from '@/components/ui/Avatar.vue';
    import Input from '@/components/ui/Input.vue';
    import FormGroup from '@/components/ui/FormGroup.vue';
    import Modal from '@/components/ui/Modal.vue';
    import Skeleton from '@/components/ui/Skeleton.vue';
    import ModalConcluirAluno from '@/modules/professor/components/ModalConcluirAluno.vue';

    import DashboardAbaFaltantes from '@/modules/shared/components/dashboard/DashboardAbaFaltantes.vue';
    import DashboardAbaPrazos from '@/modules/shared/components/dashboard/DashboardAbaPrazos.vue';
    import DashboardAbaCertificados from '@/modules/shared/components/dashboard/DashboardAbaCertificados.vue';

    const ABAS_VALIDAS = new Set(['faltantes', 'prazos', 'certificados']);

    const router = useRouter();
    const route = useRoute();

    const basePath = computed(() => {
        if (route.path.startsWith('/secretaria')) return '/secretaria';
        if (route.path.startsWith('/admin')) return '/admin';
        return '/professor';
    });

    const ehSecretaria = computed(() => {
        return (sessionStorage.getItem('tipo_usuario') || '').toLowerCase() === 'secretaria';
    });

    const nomeUsuarioLogado = computed(() => {
        return sessionStorage.getItem('nome_usuario') || 'Colaborador';
    });

    // Store global de pendências
    const {
        carregando,
        listaFaltantes,
        faltantesAcaoImediata,
        listaPrazos,
        listaCertificados,
        totalCursando,
        contatosHoje,
        metaContatosDia,
        progressoMetaDiaria,
        metaDiariaAtingida,
        carregarDadosGlobais
    } = usePendencias();

    // Estados da interface
    const abaAtiva = ref('faltantes');
    const filtroPrazo = ref('todos');
    const termoPesquisa = ref('');

    const modalConcluirAberto = ref(false);
    const matriculaParaConcluir = ref(null);

    const modalContatoAberto = ref(false);
    const itemContatoSelecionado = ref(null);
    const observacaoContato = ref('');
    const salvandoContato = ref(false);

    // Sincroniza aba ativa com ?aba=... vindo do sino, faixa ou modal
    watch(
        () => route.query.aba,
        (abaQuery) => {
            if (typeof abaQuery === 'string' && ABAS_VALIDAS.has(abaQuery)) {
                abaAtiva.value = abaQuery;
            }
        },
        { immediate: true }
    );

    const selecionarAba = (novaAba) => {
        if (abaAtiva.value !== novaAba) {
            abaAtiva.value = novaAba;
            filtroPrazo.value = 'todos';
        }
        if (route.query.aba !== novaAba) {
            router.replace({ query: { ...route.query, aba: novaAba } });
        }
    };

    // Separação entre matrículas vencidas e a vencer na fila de prazos
    const resumoPrazos = computed(() => {
        let vencidos = 0;
        let aVencer = 0;

        listaPrazos.value.forEach(item => {
            if (item.diasRestantes < 0) vencidos++;
            else aVencer++;
        });

        return {
            todos: listaPrazos.value.length,
            vencidos,
            aVencer
        };
    });

    const cabecalhoFila = computed(() => {
        if (abaAtiva.value === 'faltantes') {
            return {
                titulo: 'Alunos Faltantes',
                subtitulo: 'Sem registro de presença há 14 dias ou mais',
                total: listaFaltantes.value.length
            };
        }

        if (abaAtiva.value === 'prazos') {
            return {
                titulo: 'Prazos e Vencidos',
                subtitulo: 'Matrículas com término vencido ou previsto em até 30 dias',
                total: listaPrazos.value.length
            };
        }

        return {
            titulo: 'Certificados Pendentes',
            subtitulo: 'Alunos concluídos aguardando solicitação, emissão ou entrega',
            total: listaCertificados.value.length
        };
    });

    const temFiltrosAtivos = computed(() => {
        return Boolean(
            termoPesquisa.value.trim() ||
            (abaAtiva.value === 'prazos' && filtroPrazo.value !== 'todos')
        );
    });

    const limparFiltros = () => {
        termoPesquisa.value = '';
        filtroPrazo.value = 'todos';
    };

    // Filtra a fila ativa por subfiltro (em prazos) e busca textual
    const itensExibidos = computed(() => {
        const termo = termoPesquisa.value.toLowerCase().trim();
        let base = [];

        if (abaAtiva.value === 'faltantes') {
            base = listaFaltantes.value;
        } else if (abaAtiva.value === 'prazos') {
            if (filtroPrazo.value === 'vencidos') {
                base = listaPrazos.value.filter(item => item.diasRestantes < 0);
            } else if (filtroPrazo.value === 'a_vencer') {
                base = listaPrazos.value.filter(item => item.diasRestantes >= 0);
            } else {
                base = listaPrazos.value;
            }
        } else if (abaAtiva.value === 'certificados') {
            base = listaCertificados.value;
        }

        if (!termo) return base;

        return base.filter(item =>
            (item.aluno?.nome?.toLowerCase() || '').includes(termo) ||
            (item.aluno?.codigo?.toLowerCase() || '').includes(termo) ||
            (item.curso?.nome?.toLowerCase() || '').includes(termo)
        );
    });

    const abrirModalContato = (item) => {
        itemContatoSelecionado.value = item;
        observacaoContato.value = '';
        modalContatoAberto.value = true;
    };

    // Salva novo contato com nome do responsável
    const confirmarRegistroContato = async () => {
        if (!itemContatoSelecionado.value) return;

        salvandoContato.value = true;
        try {
            const { error } = await supabase
                .from('registro_contato')
                .insert([{
                    matricula_id: itemContatoSelecionado.value.id,
                    data_contato: getHojeString(),
                    usuario_nome: nomeUsuarioLogado.value,
                    observacao: observacaoContato.value.trim() || null
                }]);

            if (error) throw error;

            toast.success('Sucesso', `Contato com ${formatarNome(itemContatoSelecionado.value.aluno?.nome)} registrado!`);
            modalContatoAberto.value = false;

            carregarDadosGlobais(true);
        } catch (err) {
            console.error('Erro ao registrar contato:', err);
            toast.error('Erro', 'Não foi possível salvar o contato.');
        } finally {
            salvandoContato.value = false;
        }
    };

    const atualizarCertificado = async ({ matriculaId, novoStatus }) => {
        try {
            const { error } = await supabase
                .from('matricula')
                .update({
                    situacao_certificado: novoStatus,
                    atualizado_em: new Date().toISOString()
                })
                .eq('id', matriculaId);

            if (error) throw error;
            toast.success('Sucesso', 'Status do certificado atualizado!');

            carregarDadosGlobais(true);
        } catch (err) {
            console.error('Erro ao atualizar certificado:', err);
            toast.error('Erro', 'Não foi possível atualizar o certificado.');
        }
    };

    const abrirModalConcluir = (item) => {
        matriculaParaConcluir.value = item;
        modalConcluirAberto.value = true;
    };

    const irParaEditarAluno = (item) => {
        router.push(`${basePath.value}/editar-aluno/${item.aluno_id}?matricula=${item.id}`);
    };

    // Atualização silenciosa via Maestro
    const atualizarSilencioso = () => carregarDadosGlobais(true);

    onMounted(() => {
        carregarDadosGlobais();

        document.addEventListener('db-update-matricula', atualizarSilencioso);
        document.addEventListener('db-update-presenca', atualizarSilencioso);
        document.addEventListener('db-update-contato', atualizarSilencioso);
        document.addEventListener('db-update-aluno', atualizarSilencioso);
    });

    onUnmounted(() => {
        document.removeEventListener('db-update-matricula', atualizarSilencioso);
        document.removeEventListener('db-update-presenca', atualizarSilencioso);
        document.removeEventListener('db-update-contato', atualizarSilencioso);
        document.removeEventListener('db-update-aluno', atualizarSilencioso);
    });
</script>

<template>
    <div class="w-full space-y-5 pb-12">
        <!-- Cabeçalho Limpo da Página -->
        <div class="space-y-1">
            <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Dashboard
            </h1>
            <p class="text-xs sm:text-sm text-muted-foreground">
                Selecione um indicador abaixo para acompanhar as filas operacionais do dia.
            </p>
        </div>

        <!-- Cards de Resumo (KPIs) — Seletores Principais das Filas -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <!-- Card 1: Faltantes -->
            <Card
                role="button"
                tabindex="0"
                :aria-pressed="abaAtiva === 'faltantes'"
                class="cursor-pointer transition-all hover:shadow-md border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                :class="
                    abaAtiva === 'faltantes'
                        ? 'border-rose-500 bg-rose-500/5 shadow-sm'
                        : 'border-border/60 hover:border-rose-500/40'
                "
                @click="selecionarAba('faltantes')"
                @keydown.enter="selecionarAba('faltantes')"
                @keydown.space.prevent="selecionarAba('faltantes')"
            >
                <CardContent class="p-3.5 sm:p-4 flex items-center justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Faltantes (+14d)
                        </p>
                        <p class="text-xl sm:text-2xl font-bold text-foreground mt-1 tabular-nums">
                            {{ listaFaltantes.length }}
                        </p>
                        <span class="hidden sm:inline text-xs text-rose-600 dark:text-rose-400 font-medium">
                            Precisam de acompanhamento
                        </span>
                    </div>
                    <div class="p-2.5 sm:p-3 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
                        <AlertTriangle class="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                </CardContent>
            </Card>

            <!-- Card 2: Prazos e Vencidos -->
            <Card
                role="button"
                tabindex="0"
                :aria-pressed="abaAtiva === 'prazos'"
                class="cursor-pointer transition-all hover:shadow-md border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                :class="
                    abaAtiva === 'prazos'
                        ? 'border-amber-500 bg-amber-500/5 shadow-sm'
                        : 'border-border/60 hover:border-amber-500/40'
                "
                @click="selecionarAba('prazos')"
                @keydown.enter="selecionarAba('prazos')"
                @keydown.space.prevent="selecionarAba('prazos')"
            >
                <CardContent class="p-3.5 sm:p-4 flex items-center justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Prazos e Vencidos
                        </p>
                        <p class="text-xl sm:text-2xl font-bold text-foreground mt-1 tabular-nums">
                            {{ listaPrazos.length }}
                        </p>
                        <span class="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium tabular-nums">
                            <span
                                v-if="resumoPrazos.vencidos > 0"
                                class="text-rose-600 dark:text-rose-400"
                            >
                                {{ resumoPrazos.vencidos }} {{ resumoPrazos.vencidos === 1 ? 'vencido' : 'vencidos' }}
                            </span>
                            <span v-if="resumoPrazos.vencidos > 0" class="text-muted-foreground">·</span>
                            <span class="text-amber-600 dark:text-amber-400">
                                {{ resumoPrazos.aVencer }} a vencer
                            </span>
                        </span>
                    </div>
                    <div class="p-2.5 sm:p-3 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
                        <Clock class="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                </CardContent>
            </Card>

            <!-- Card 3: Certificados -->
            <Card
                role="button"
                tabindex="0"
                :aria-pressed="abaAtiva === 'certificados'"
                class="cursor-pointer transition-all hover:shadow-md border-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                :class="
                    abaAtiva === 'certificados'
                        ? 'border-indigo-500 bg-indigo-500/5 shadow-sm'
                        : 'border-border/60 hover:border-indigo-500/40'
                "
                @click="selecionarAba('certificados')"
                @keydown.enter="selecionarAba('certificados')"
                @keydown.space.prevent="selecionarAba('certificados')"
            >
                <CardContent class="p-3.5 sm:p-4 flex items-center justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Certificados
                        </p>
                        <p class="text-xl sm:text-2xl font-bold text-foreground mt-1 tabular-nums">
                            {{ listaCertificados.length }}
                        </p>
                        <span class="hidden sm:inline text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                            Aguardando emissão/entrega
                        </span>
                    </div>
                    <div class="p-2.5 sm:p-3 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 shrink-0">
                        <Award class="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                </CardContent>
            </Card>

            <!-- Card 4: Total Ativos (Informativo) -->
            <Card class="border-2 border-border/60">
                <CardContent class="p-3.5 sm:p-4 flex items-center justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-muted-foreground truncate">
                            Matrículas Ativas
                        </p>
                        <p class="text-xl sm:text-2xl font-bold text-foreground mt-1 tabular-nums">
                            {{ totalCursando }}
                        </p>
                        <span class="hidden sm:inline text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                            Alunos cursando atualmente
                        </span>
                    </div>
                    <div class="p-2.5 sm:p-3 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 shrink-0">
                        <Users class="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                </CardContent>
            </Card>
        </div>

        <!-- Painel da Fila Selecionada -->
        <Card class="min-h-[60dvh] flex flex-col overflow-hidden">
            <!-- Barra Contextual da Fila Ativa -->
            <div class="p-4 border-b border-border flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                <div class="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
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
                </div>

                <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                    <!-- Subfiltros Exclusivos da Fila de Prazos (Vencidos vs A Vencer) -->
                    <div
                        v-if="abaAtiva === 'prazos'"
                        class="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0"
                    >
                        <Button
                            size="sm"
                            class="h-9 px-3 text-xs whitespace-nowrap shrink-0 tabular-nums"
                            :variant="filtroPrazo === 'todos' ? 'default' : 'outline'"
                            @click="filtroPrazo = 'todos'"
                        >
                            Todos ({{ resumoPrazos.todos }})
                        </Button>
                        <Button
                            size="sm"
                            class="h-9 px-3 text-xs whitespace-nowrap shrink-0 tabular-nums"
                            :variant="filtroPrazo === 'vencidos' ? 'default' : 'outline'"
                            @click="filtroPrazo = 'vencidos'"
                        >
                            Vencidos ({{ resumoPrazos.vencidos }})
                        </Button>
                        <Button
                            size="sm"
                            class="h-9 px-3 text-xs whitespace-nowrap shrink-0 tabular-nums"
                            :variant="filtroPrazo === 'a_vencer' ? 'default' : 'outline'"
                            @click="filtroPrazo = 'a_vencer'"
                        >
                            A vencer ({{ resumoPrazos.aVencer }})
                        </Button>
                    </div>

                    <div class="relative w-full sm:w-64">
                        <Search class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                        <Input
                            v-model="termoPesquisa"
                            placeholder="Filtrar por aluno ou curso..."
                            class="pl-9 h-9 text-sm"
                        />
                    </div>
                </div>
            </div>

            <!-- Barra compacta de Meta Diária de Contatos (Exclusiva Secretaria na aba Faltantes) -->
            <div
                v-if="ehSecretaria && abaAtiva === 'faltantes' && !carregando"
                class="px-4 py-3 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                :class="metaDiariaAtingida ? 'bg-emerald-500/5' : 'bg-muted/30'"
            >
                <div class="flex items-center gap-2.5 text-xs">
                    <div
                        class="flex h-7 w-7 items-center justify-center rounded-md shrink-0"
                        :class="
                            metaDiariaAtingida
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                        "
                    >
                        <CheckCircle2 v-if="metaDiariaAtingida" class="w-4 h-4" />
                        <PhoneCall v-else class="w-4 h-4" />
                    </div>

                    <div>
                        <p class="font-semibold text-foreground">
                            Contatos registrados hoje:
                            <span class="tabular-nums">{{ contatosHoje }} / {{ metaContatosDia }}</span>
                        </p>
                        <p class="text-muted-foreground">
                            <template v-if="metaDiariaAtingida">
                                Meta diária atingida! Restam {{ faltantesAcaoImediata.length }} alunos aguardando contato na fila.
                            </template>
                            <template v-else>
                                Faltam {{ metaContatosDia - contatosHoje }}
                                {{ metaContatosDia - contatosHoje === 1 ? 'contato' : 'contatos' }}
                                para bater a meta de hoje · {{ faltantesAcaoImediata.length }} sem retorno na fila.
                            </template>
                        </p>
                    </div>
                </div>

                <div class="flex items-center gap-2.5 sm:w-48 shrink-0">
                    <div class="h-2 flex-1 rounded-full bg-muted overflow-hidden">
                        <div
                            class="h-full rounded-full transition-all duration-300"
                            :class="metaDiariaAtingida ? 'bg-emerald-500' : 'bg-indigo-600 dark:bg-indigo-500'"
                            :style="{ width: `${progressoMetaDiaria}%` }"
                        ></div>
                    </div>
                    <span class="text-xs font-semibold text-muted-foreground tabular-nums w-9 text-right">
                        {{ progressoMetaDiaria }}%
                    </span>
                </div>
            </div>

            <div v-if="carregando" class="flex-1 divide-y divide-border" aria-busy="true" aria-label="Carregando pendências">
                <div v-for="i in 5" :key="i" class="flex items-center justify-between gap-4 px-4 py-3.5">
                    <div class="flex items-center gap-3 flex-1 min-w-0">
                        <Skeleton class="h-10 w-10 rounded-full shrink-0" />
                        <div class="space-y-2 flex-1 max-w-xs">
                            <Skeleton class="h-4 w-44" />
                            <Skeleton class="h-3 w-32" />
                        </div>
                    </div>
                    <Skeleton class="hidden md:block h-4 w-24" />
                    <Skeleton class="hidden md:block h-6 w-24 rounded-full" />
                    <div class="flex items-center gap-2 shrink-0">
                        <Skeleton class="h-8 w-8 rounded-md" />
                        <Skeleton class="h-8 w-8 rounded-md" />
                    </div>
                </div>
            </div>

            <div
                v-else-if="itensExibidos.length === 0"
                class="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-2 text-muted-foreground"
            >
                <p class="text-sm font-medium text-foreground">
                    {{
                        temFiltrosAtivos
                            ? 'Nenhuma pendência encontrada para os filtros aplicados.'
                            : 'Nenhuma pendência encontrada nesta categoria.'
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
                <DashboardAbaFaltantes
                    v-if="abaAtiva === 'faltantes'"
                    :itens="itensExibidos"
                    @abrir-contato="abrirModalContato"
                    @editar-aluno="irParaEditarAluno"
                />

                <DashboardAbaPrazos
                    v-else-if="abaAtiva === 'prazos'"
                    :itens="itensExibidos"
                    @concluir="abrirModalConcluir"
                    @editar-aluno="irParaEditarAluno"
                />

                <DashboardAbaCertificados
                    v-else-if="abaAtiva === 'certificados'"
                    :itens="itensExibidos"
                    @alterar-certificado="atualizarCertificado"
                />
            </CardContent>
        </Card>

        <!-- Modal de Registro e Histórico de Contato -->
        <Modal
            v-model="modalContatoAberto"
            title="Acompanhamento de Faltas"
            size="md"
        >
            <div v-if="itemContatoSelecionado" class="space-y-4">
                <!-- Resumo do Aluno -->
                <div class="flex items-center gap-3 p-3 rounded-lg bg-muted border border-border">
                    <Avatar :name="itemContatoSelecionado.aluno?.nome" />
                    <div class="min-w-0 flex-1">
                        <p class="font-bold text-sm text-foreground truncate">
                            {{ formatarNome(itemContatoSelecionado.aluno?.nome) }}
                        </p>
                        <p class="text-xs text-muted-foreground truncate">
                            {{ itemContatoSelecionado.curso?.nome }} •
                            <span class="text-rose-600 dark:text-rose-400 font-medium">{{ itemContatoSelecionado.diasAusente }} dias sem presença</span>
                        </p>
                    </div>
                </div>

                <!-- Nova Observação -->
                <FormGroup label="Nova Observação de Contato (Opcional)" id="obs-contato">
                    <textarea
                        id="obs-contato"
                        v-model="observacaoContato"
                        rows="3"
                        placeholder="Descreva o motivo da ausência ou resultado da ligação..."
                        class="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                    ></textarea>
                </FormGroup>

                <!-- Histórico de Contatos Anteriores -->
                <div v-if="itemContatoSelecionado.historicoContatos?.length > 0" class="space-y-2 pt-2 border-t border-border">
                    <h4 class="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <MessageSquare class="w-3.5 h-3.5" />
                        Histórico de Contatos ({{ itemContatoSelecionado.historicoContatos.length }})
                    </h4>

                    <div class="max-h-52 overflow-y-auto space-y-2.5 pr-1">
                        <div
                            v-for="reg in itemContatoSelecionado.historicoContatos"
                            :key="reg.id"
                            class="p-3 rounded-md bg-muted border border-border text-xs space-y-1"
                        >
                            <div class="flex items-center justify-between text-muted-foreground font-semibold border-b border-border pb-1">
                                <div>
                                    <span>Contato realizado</span>
                                    <span v-if="reg.usuario_nome" class="text-[11px] text-muted-foreground"> - {{ formatarNome(reg.usuario_nome) }}</span>
                                </div>
                                <span class="tabular-nums">{{ formatarDataBR(reg.data_contato) }}</span>
                            </div>
                            <div class="pt-0.5 space-y-0.5">
                                <p class="text-foreground whitespace-pre-wrap break-words leading-relaxed">
                                    {{ reg.observacao || 'Sem observações registradas.' }}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <template #footer>
                <Button variant="ghost" @click="modalContatoAberto = false" :disabled="salvandoContato">
                    Fechar
                </Button>
                <Button variant="default" @click="confirmarRegistroContato" :disabled="salvandoContato">
                    {{ salvandoContato ? 'Salvando...' : 'Registrar Novo Contato' }}
                </Button>
            </template>
        </Modal>

        <!-- Modal de Conclusão -->
        <ModalConcluirAluno
            v-model="modalConcluirAberto"
            :matricula="matriculaParaConcluir"
            @concluido="carregarDadosGlobais(true)"
        />
    </div>
</template>