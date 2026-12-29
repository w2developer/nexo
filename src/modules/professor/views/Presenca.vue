<script setup>
    import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
    import { supabase } from '@/lib/supabase';
    import { useRouter, useRoute } from 'vue-router';
    import {
        Search,
        Check,
        RotateCcw,
        MoreVertical,
        UserPen,
        ClipboardClock,
        SquareCheck,
        Trash2,
        CopyPlus
    } from '@lucide/vue';
    import Modal from '@/components/ui/Modal.vue';

    import { turnos, diaSemana, horas } from '@/utils/constants';
    import {
        getDiaAtual,
        getHoraETurnoAtual,
        getHojeString,
        formatarDataBR,
        isDuasSemanasAtras,
        isDataVencida,
        textoPrevisaoTermino,
        calcularTempoRestante,
        getUltimaPresenca
    } from '@/utils/dateHelpers';
    import { formatarNome } from '@/utils/formatters';
    import { usePreferencias } from '@/composables/usePreferencias';
    import { toast } from '@/composables/useToast';

    import Avatar from '@/components/ui/Avatar.vue';
    import Button from '@/components/ui/Button.vue';
    import Card from '@/components/ui/Card.vue';
    import CardContent from '@/components/ui/CardContent.vue';
    import Dropdown from '@/components/ui/Dropdown.vue';
    import Input from '@/components/ui/Input.vue';
    import Select from '@/components/ui/Select.vue';
    import Skeleton from '@/components/ui/Skeleton.vue';
    import Table from '@/components/ui/Table.vue';
    import TableHeader from '@/components/ui/TableHeader.vue';
    import TableHead from '@/components/ui/TableHead.vue';
    import TableCell from '@/components/ui/TableCell.vue';
    import TableBody from '@/components/ui/TableBody.vue';
    import TableRow from '@/components/ui/TableRow.vue';
    import Tooltip from '@/components/ui/Tooltip.vue';

    import ModalConcluirAluno from '../components/ModalConcluirAluno.vue';
    import ModalExcluirAluno from '@/modules/shared/components/ModalExcluirAluno.vue';

    const router = useRouter();
    const route = useRoute();
    const { reorganizarListaPresenca } = usePreferencias();

    const basePath = computed(() => {
        return route.path.startsWith('/admin') ? '/admin' : '/professor';
    });

    const irParaNovaMatricula = (item) => {
        router.push(`${basePath.value}/nova-matricula/${item.aluno_id}`);
    };

    const irParaEditarAluno = (item) => {
        router.push(`${basePath.value}/editar-aluno/${item.aluno_id}?matricula=${item.id}`);
    };

    const alunos = ref([]);
    const carregandoAlunos = ref(true);
    const erroAlunos = ref(false);
    const presencasConfirmadas = ref([]);

    const termoPesquisa = ref('');
    const infoAtual = getHoraETurnoAtual();
    const turnoSelecionado = ref(infoAtual.turno);
    const diaSelecionando = ref(getDiaAtual());
    const horaSelecionada = ref(infoAtual.hora);

    const modalConcluirAberto = ref(false);
    const matriculaSelecionada = ref(null);
    const modalExclusaoAberto = ref(false);
    const alunoParaExcluir = ref(null);

    const modalLimparContatoAberto = ref(false);
    const matriculaParaLimparContato = ref(null);

    const abrirModalConcluir = (item) => {
        matriculaSelecionada.value = item;
        modalConcluirAberto.value = true;
    };

    const abrirModalExclusao = (item) => {
        if (!item.aluno) return;
        alunoParaExcluir.value = item.aluno;
        modalExclusaoAberto.value = true;
    };

    const aoExcluirAluno = (alunoIdExcluido) => {
        alunos.value = alunos.value.filter(item => item.aluno_id !== alunoIdExcluido);
    };

    // Verifica se existem registros de contato antes de confirmar a presenca
    const iniciarTogglePresenca = async (item) => {
        const jaConfirmado = presencasConfirmadas.value.includes(item.id);

        if (jaConfirmado) {
            efetivarTogglePresenca(item, false);
            return;
        }

        try {
            const { data: contatos, error } = await supabase
                .from('registro_contato')
                .select('id')
                .eq('matricula_id', item.id)
                .limit(1);

            if (error) throw error;

            if (contatos && contatos.length > 0) {
                matriculaParaLimparContato.value = item;
                modalLimparContatoAberto.value = true;
            } else {
                efetivarTogglePresenca(item, false);
            }
        } catch (err) {
            console.error('Erro ao verificar histórico de contato:', err);
            efetivarTogglePresenca(item, false);
        }
    };

    // Persiste a marcacao ou remocao da presenca no banco com atualizacao otimista
    const efetivarTogglePresenca = async (item, limparContatos = false) => {
        const dataHoje = getHojeString();
        const jaConfirmado = presencasConfirmadas.value.includes(item.id);
        const alunoIndex = alunos.value.findIndex(a => a.id === item.id);

        if (jaConfirmado) {
            presencasConfirmadas.value = presencasConfirmadas.value.filter(pid => pid !== item.id);
            if (alunoIndex !== -1 && alunos.value[alunoIndex].registro_presenca) {
                alunos.value[alunoIndex].registro_presenca = alunos.value[alunoIndex].registro_presenca.filter(
                    p => p.data_presenca !== dataHoje
                );
            }
        } else {
            presencasConfirmadas.value = [...presencasConfirmadas.value, item.id];
            if (alunoIndex !== -1) {
                const presencasAntigas = alunos.value[alunoIndex].registro_presenca || [];
                alunos.value[alunoIndex].registro_presenca = [...presencasAntigas, { data_presenca: dataHoje }];
            }
        }

        try {
            if (!jaConfirmado && limparContatos) {
                const { error: erroLimpeza } = await supabase
                    .from('registro_contato')
                    .delete()
                    .eq('matricula_id', item.id);

                if (erroLimpeza) throw erroLimpeza;
            }

            if (jaConfirmado) {
                const { error } = await supabase
                    .from('registro_presenca')
                    .delete()
                    .match({ matricula_id: item.id, data_presenca: dataHoje });
                if (error) throw error;
            } else {
                const { error } = await supabase
                    .from('registro_presenca')
                    .insert([{ matricula_id: item.id, data_presenca: dataHoje }]);
                if (error) throw error;
            }

            await supabase
                .from('matricula')
                .update({ atualizado_em: new Date().toISOString() })
                .eq('id', item.id);

            modalLimparContatoAberto.value = false;
        } catch (err) {
            console.error('Erro ao salvar presença:', err);
            toast.error('Erro', 'Erro de conexão. A ação foi desfeita.');
            buscarAlunos(true);
        }
    };

    const horasFiltradas = computed(() => {
        if (!turnoSelecionado.value) return horas;
        return horas.filter(hora => hora.turno === turnoSelecionado.value);
    });

    watch(turnoSelecionado, (novoTurno) => {
        if (!novoTurno) {
            horaSelecionada.value = null;
            return;
        }

        const horaValidaNoTurno = horasFiltradas.value.some(h => h.value === horaSelecionada.value);
        if (!horaValidaNoTurno && horasFiltradas.value.length > 0) {
            horaSelecionada.value = horasFiltradas.value[0].value;
        }
    });

    const estaNoHorarioAtual = computed(() => {
        const atual = getHoraETurnoAtual();
        const diaAtual = getDiaAtual();

        return (
            !termoPesquisa.value.trim() &&
            turnoSelecionado.value === atual.turno &&
            diaSelecionando.value === diaAtual &&
            horaSelecionada.value === atual.hora
        );
    });

    const restaurarHorarioAtual = () => {
        const atual = getHoraETurnoAtual();
        termoPesquisa.value = '';
        diaSelecionando.value = getDiaAtual();
        horaSelecionada.value = atual.hora;
        turnoSelecionado.value = atual.turno;
    };

    const alunosListagem = computed(() => {
        const termo = termoPesquisa.value.toLowerCase().trim();

        const filtrados = alunos.value.filter(item => {
            const bateTexto = (item.aluno?.nome?.toLowerCase() || '').includes(termo);
            if (termo) return bateTexto;

            let bateHorario = false;
            if (item.horario && Array.isArray(item.horario.horario)) {
                bateHorario = item.horario.horario.some(h => {
                    const matchTurno = !turnoSelecionado.value || h.turno === turnoSelecionado.value;
                    const matchDia = !diaSelecionando.value || (h.dia_semana && h.dia_semana.toLowerCase() === diaSelecionando.value.toLowerCase());
                    const matchHora = !horaSelecionada.value || h.hora_inicio === horaSelecionada.value;
                    return matchTurno && matchDia && matchHora;
                });
            } else if (!turnoSelecionado.value && !diaSelecionando.value && !horaSelecionada.value) {
                bateHorario = true;
            }
            return bateHorario;
        });

        return filtrados.slice().sort((a, b) => {
            if (reorganizarListaPresenca.value) {
                const aConfirmado = presencasConfirmadas.value.includes(a.id);
                const bConfirmado = presencasConfirmadas.value.includes(b.id);

                if (aConfirmado !== bConfirmado) return aConfirmado ? 1 : -1;
            }

            const nomeA = a.aluno?.nome?.toLowerCase() || '';
            const nomeB = b.aluno?.nome?.toLowerCase() || '';
            return nomeA.localeCompare(nomeB);
        });
    });

    const presentesNoFiltro = computed(() => {
        return alunosListagem.value.filter(item =>
            presencasConfirmadas.value.includes(item.id)
        ).length;
    });

    const totalPresenciaisNoFiltro = computed(() => {
        return alunosListagem.value.filter(item => item.ead !== true).length;
    });

    const todosPresentesNoFiltro = computed(() => {
        return totalPresenciaisNoFiltro.value > 0 && presentesNoFiltro.value >= totalPresenciaisNoFiltro.value;
    });

    const buscarAlunos = async (silencioso = false) => {
        try {
            if (!silencioso) carregandoAlunos.value = true;

            const { data, error: supabaseError } = await supabase
                .from('matricula')
                .select('*, aluno(*), curso(*), registro_presenca(data_presenca)')
                .eq('situacao', 'cursando');

            if (supabaseError) throw supabaseError;

            alunos.value = data || [];
            const dataHojeString = getHojeString();

            presencasConfirmadas.value = alunos.value
                .filter(item => item.registro_presenca?.some(p => p.data_presenca === dataHojeString))
                .map(item => item.id);
        } catch (err) {
            erroAlunos.value = err.message;
        } finally {
            if (!silencioso) carregandoAlunos.value = false;
        }
    };

    const atualizarSilencioso = () => buscarAlunos(true);

    onMounted(() => {
        buscarAlunos();
        document.addEventListener('db-update-matricula', atualizarSilencioso);
        document.addEventListener('db-update-aluno', atualizarSilencioso);
        document.addEventListener('db-update-presenca', atualizarSilencioso);
    });

    onUnmounted(() => {
        document.removeEventListener('db-update-matricula', atualizarSilencioso);
        document.removeEventListener('db-update-aluno', atualizarSilencioso);
        document.removeEventListener('db-update-presenca', atualizarSilencioso);
    });
</script>

<template>
    <div class="w-full space-y-5 pb-12">
        <!-- Cabecalho Limpo da Pagina -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="space-y-1 min-w-0">
                <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                    Marcar Presença
                </h1>
                <p class="text-xs sm:text-sm text-muted-foreground">
                    Registre a frequência diária das turmas por turno, dia e horário.
                </p>
            </div>

            <div
                v-if="!carregandoAlunos && !erroAlunos"
                class="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold tabular-nums self-start sm:self-auto shrink-0 transition-colors"
                :class="
                    todosPresentesNoFiltro
                        ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                        : 'border-border bg-card text-foreground'
                "
            >
                <span
                    class="h-2 w-2 rounded-full shrink-0"
                    :class="todosPresentesNoFiltro ? 'bg-emerald-500' : 'bg-primary'"
                ></span>
                <span>{{ presentesNoFiltro }} / {{ alunosListagem.length }} presentes</span>
            </div>
        </div>

        <!-- Card Unico: Filtros Compactos + Lista Operacional -->
        <Card class="min-h-[65dvh] flex flex-col overflow-hidden">
            <!-- Barra Superior de Filtros (1 linha no desktop) -->
            <div class="p-4 border-b border-border">
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
                    <div class="relative sm:col-span-2 lg:col-span-5">
                        <Search class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                        <Input
                            v-model="termoPesquisa"
                            placeholder="Buscar aluno pelo nome..."
                            aria-label="Buscar aluno pelo nome"
                            class="pl-9 h-9 text-sm"
                        />
                    </div>

                    <div class="lg:col-span-2">
                        <Select
                            v-model="turnoSelecionado"
                            :options="turnos"
                            placeholder="Todos os turnos"
                            class="h-9 text-sm"
                        />
                    </div>

                    <div class="lg:col-span-3">
                        <Select
                            v-model="diaSelecionando"
                            :options="diaSemana"
                            placeholder="Todos os dias"
                            class="h-9 text-sm"
                        />
                    </div>

                    <div class="lg:col-span-2">
                        <Select
                            v-model="horaSelecionada"
                            :options="horasFiltradas"
                            placeholder="Todos os horários"
                            class="h-9 text-sm"
                        />
                    </div>
                </div>
            </div>

            <!-- Faixa de Resumo do Filtro -->
            <div class="px-4 py-2.5 border-b border-border bg-muted/25 flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span class="tabular-nums">
                        Exibindo <strong class="text-foreground">{{ alunosListagem.length }}</strong>
                        {{ alunosListagem.length === 1 ? 'aluno' : 'alunos' }}
                        <template v-if="termoPesquisa.trim()"> para "{{ termoPesquisa.trim() }}"</template>
                    </span>

                    <Button
                        v-if="!estaNoHorarioAtual"
                        type="button"
                        size="sm"
                        variant="ghost"
                        class="h-7 px-2 text-xs text-primary hover:text-primary hover:bg-primary/10"
                        @click="restaurarHorarioAtual"
                    >
                        <RotateCcw class="w-3 h-3 mr-1" />
                        Horário atual
                    </Button>
                </div>
            </div>

            <div v-if="carregandoAlunos" class="flex-1 divide-y divide-border" aria-busy="true" aria-label="Carregando lista de presença">
                <div v-for="i in 6" :key="i" class="flex items-center justify-between gap-4 px-4 py-3.5">
                    <div class="flex items-center gap-3 flex-1 min-w-0">
                        <Skeleton class="h-10 w-10 rounded-full shrink-0" />
                        <div class="space-y-2 flex-1 max-w-xs">
                            <Skeleton class="h-4 w-40" />
                            <Skeleton class="h-3 w-28" />
                        </div>
                    </div>
                    <Skeleton class="hidden min-[550px]:block h-4 w-24" />
                    <Skeleton class="hidden min-[550px]:block h-4 w-20" />
                    <div class="flex items-center gap-2 shrink-0">
                        <Skeleton class="h-8 w-20 rounded-md" />
                        <Skeleton class="h-8 w-8 rounded-md" />
                    </div>
                </div>
            </div>

            <div v-else-if="erroAlunos" class="flex-1 flex items-center justify-center p-12 text-sm text-red-500 dark:text-red-400">
                Erro ao buscar dados: {{ erroAlunos }}
            </div>

            <div
                v-else-if="alunosListagem.length === 0"
                class="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-2 text-muted-foreground"
            >
                <p class="text-sm font-medium text-foreground">
                    Nenhum aluno encontrado para os filtros atuais.
                </p>
                <Button
                    v-if="!estaNoHorarioAtual"
                    type="button"
                    size="sm"
                    variant="outline"
                    class="mt-1 h-8 text-xs"
                    @click="restaurarHorarioAtual"
                >
                    <RotateCcw class="w-3.5 h-3.5 mr-1.5" />
                    Voltar para o horário atual
                </Button>
            </div>

            <CardContent v-else class="p-0 flex-1">
                <div class="min-h-[300px]">
                    <Table>
                        <TableHeader class="bg-muted/50">
                            <TableRow>
                                <TableHead class="pl-3 sm:pl-4">Aluno</TableHead>
                                <TableHead class="text-center hidden min-[550px]:table-cell">Previsão de Término</TableHead>
                                <TableHead class="text-center hidden min-[550px]:table-cell">Última Presença</TableHead>
                                <TableHead class="text-end pr-3 sm:pr-4">Ações</TableHead>
                            </TableRow>
                        </TableHeader>

                        <TableBody>
                            <TransitionGroup name="list">
                                <TableRow
                                    v-for="item in alunosListagem"
                                    :key="item.id"
                                    class="presenca-linha align-middle transition-[background-color,opacity] duration-200"
                                    :class="{ 'opacity-60 bg-muted/60': presencasConfirmadas.includes(item.id) }"
                                >
                                    <TableCell class="presenca-celula-aluno pl-3 sm:pl-4 py-3 transition-shadow duration-200">
                                        <div class="flex items-center gap-2.5 sm:gap-3">
                                            <Avatar
                                                :name="item.aluno?.nome"
                                                class="presenca-avatar transition-shadow duration-200 shrink-0"
                                            />
                                            <div class="flex flex-col min-w-0">
                                                <span class="presenca-nome font-semibold text-sm text-foreground leading-snug transition-colors duration-200">
                                                    {{ formatarNome(item.aluno?.nome) }}
                                                </span>
                                                <span class="text-xs text-muted-foreground leading-snug sm:truncate sm:max-w-[300px]">
                                                    {{ item.curso?.nome || 'Curso não informado' }}
                                                </span>

                                                <!-- Metadados compactos no mobile (< 550px) -->
                                                <div class="min-[550px]:hidden flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-[11px] tabular-nums">
                                                    <span
                                                        v-if="isDataVencida(item.data_fim)"
                                                        class="inline-flex items-center rounded-full border border-rose-500/25 bg-rose-500/10 px-1.5 py-0 font-semibold text-rose-600 dark:text-rose-400"
                                                    >
                                                        Vencido · {{ textoPrevisaoTermino(item.data_fim) }}
                                                    </span>
                                                    <span v-else class="text-muted-foreground">
                                                        Fim: {{ textoPrevisaoTermino(item.data_fim) }}
                                                    </span>

                                                    <span class="text-muted-foreground/50">·</span>

                                                    <span
                                                        v-if="item.ead !== true"
                                                        :class="isDuasSemanasAtras(getUltimaPresenca(item.registro_presenca)) ? 'font-semibold text-rose-600 dark:text-rose-400' : 'text-muted-foreground'"
                                                    >
                                                        Últ: {{ formatarDataBR(getUltimaPresenca(item.registro_presenca)) }}
                                                    </span>
                                                    <span v-else class="text-muted-foreground font-medium">EAD</span>
                                                </div>
                                            </div>
                                        </div>
                                    </TableCell>

                                    <TableCell class="text-center hidden min-[550px]:table-cell font-medium text-muted-foreground transition-colors">
                                        <Tooltip :content="calcularTempoRestante(item.data_fim)" position="top">
                                            <span
                                                v-if="isDataVencida(item.data_fim)"
                                                class="inline-flex items-center rounded-full border border-rose-500/25 bg-rose-500/10 px-2.5 py-0.5 text-xs font-semibold text-rose-600 dark:text-rose-400 cursor-help tabular-nums"
                                            >
                                                {{ textoPrevisaoTermino(item.data_fim) }}
                                            </span>
                                            <span
                                                v-else
                                                class="cursor-help underline decoration-dashed underline-offset-4 decoration-border tabular-nums"
                                            >
                                                {{ textoPrevisaoTermino(item.data_fim) }}
                                            </span>
                                        </Tooltip>
                                    </TableCell>

                                    <TableCell
                                        class="text-center hidden min-[550px]:table-cell font-medium transition-colors tabular-nums"
                                        :class="isDuasSemanasAtras(getUltimaPresenca(item.registro_presenca)) ? 'text-rose-600 dark:text-rose-400' : 'text-muted-foreground'"
                                    >
                                        <span v-if="item.ead !== true">
                                            {{ formatarDataBR(getUltimaPresenca(item.registro_presenca)) }}
                                        </span>
                                        <span v-else>EAD</span>
                                    </TableCell>

                                    <TableCell class="pr-3 sm:pr-4 py-2">
                                        <div class="flex items-center justify-end gap-1.5 sm:gap-2">
                                            <Button
                                                v-if="item.ead !== true"
                                                size="sm"
                                                variant="outline"
                                                class="presenca-acao px-2.5 sm:px-3 font-semibold transition-colors shrink-0"
                                                :class="
                                                    presencasConfirmadas.includes(item.id)
                                                        ? 'bg-background border-border text-muted-foreground hover:text-foreground hover:bg-muted'
                                                        : 'border-primary/30 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground hover:border-primary'
                                                "
                                                @click="iniciarTogglePresenca(item)"
                                            >
                                                <Check
                                                    v-if="!presencasConfirmadas.includes(item.id)"
                                                    class="hidden sm:inline-block w-3.5 h-3.5 mr-1"
                                                />
                                                <span>{{ presencasConfirmadas.includes(item.id) ? 'Desfazer' : 'Presença' }}</span>
                                            </Button>

                                            <Dropdown>
                                                <template #trigger>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        aria-label="Mais ações"
                                                        title="Mais ações"
                                                        class="presenca-acao bg-background border border-border text-foreground hover:bg-muted px-2 rounded-md transition-colors shadow-sm shrink-0"
                                                    >
                                                        <MoreVertical class="w-4 h-4" />
                                                    </Button>
                                                </template>
                                                <template #content>
                                                    <button
                                                        @click="irParaEditarAluno(item)"
                                                        class="w-full flex items-center text-left px-4 py-2 gap-2 text-foreground hover:bg-muted rounded transition-colors text-sm cursor-pointer"
                                                    >
                                                        <UserPen class="w-4 h-4" />
                                                        Editar Aluno
                                                    </button>
                                                    <button
                                                        @click="irParaNovaMatricula(item)"
                                                        class="w-full flex items-center text-left px-4 py-2 gap-2 text-foreground hover:bg-muted rounded transition-colors text-sm cursor-pointer"
                                                    >
                                                        <CopyPlus class="w-4 h-4" />
                                                        Nova Matrícula
                                                    </button>
                                                    <button
                                                        @click="$router.push(`${basePath}/horarios/${item.id}`)"
                                                        class="w-full flex items-center text-left px-4 py-2 gap-2 text-foreground hover:bg-muted rounded transition-colors text-sm cursor-pointer"
                                                    >
                                                        <ClipboardClock class="w-4 h-4" />
                                                        Gerenciar Horários
                                                    </button>
                                                    <button
                                                        @click="abrirModalConcluir(item)"
                                                        class="w-full flex items-center text-left px-4 py-2 gap-2 cursor-pointer hover:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded transition-colors text-sm font-medium"
                                                    >
                                                        <SquareCheck class="w-4 h-4" />
                                                        Concluir Aluno
                                                    </button>
                                                    <hr class="my-1 border-border" />
                                                    <button
                                                        @click="abrirModalExclusao(item)"
                                                        class="w-full flex items-center text-left px-4 py-2 gap-2 cursor-pointer hover:bg-red-500/10 text-red-600 dark:text-red-400 rounded transition-colors text-sm font-medium"
                                                    >
                                                        <Trash2 class="w-4 h-4" />
                                                        Excluir Aluno
                                                    </button>
                                                </template>
                                            </Dropdown>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            </TransitionGroup>
                        </TableBody>
                    </Table>
                </div>
            </CardContent>
        </Card>

        <ModalConcluirAluno
            v-model="modalConcluirAberto"
            :matricula="matriculaSelecionada"
            @concluido="buscarAlunos(true)"
        />

        <ModalExcluirAluno
            v-model="modalExclusaoAberto"
            :aluno="alunoParaExcluir"
            @excluido="aoExcluirAluno"
        />

        <Modal
            v-model="modalLimparContatoAberto"
            title="Atenção: Aluno Monitorado"
            size="sm"
        >
            <div class="space-y-4 text-sm text-foreground">
                <p>
                    O aluno <strong>{{ formatarNome(matriculaParaLimparContato?.aluno?.nome) }}</strong>
                    possui registros de contato por ausência.
                </p>
                <p>
                    Deseja marcar a presença e <strong>apagar</strong> o histórico de cobranças para que ele saia da lista de faltantes da secretaria?
                </p>
            </div>

            <template #footer>
                <Button variant="ghost" @click="modalLimparContatoAberto = false">
                    Cancelar
                </Button>
                <Button variant="default" @click="efetivarTogglePresenca(matriculaParaLimparContato, true)">
                    Marcar Presença e Limpar
                </Button>
            </template>
        </Modal>
    </div>
</template>

<style scoped>
    :deep(.list-move) {
        transition: transform 0.4s cubic-bezier(0.4, 0, 0.2, 1);
    }

    :deep(.presenca-linha:has(.presenca-acao:is(:hover, :focus-visible))) {
        background-color: color-mix(in oklab, var(--color-primary) 10%, transparent);
        opacity: 1;
    }

    :global(.dark) :deep(.presenca-linha:has(.presenca-acao:is(:hover, :focus-visible))) {
        background-color: color-mix(in oklab, var(--color-primary) 18%, transparent);
    }

    :deep(.presenca-linha:has(.presenca-acao:is(:hover, :focus-visible)) .presenca-celula-aluno) {
        box-shadow: inset 4px 0 0 0 var(--color-primary);
    }

    :deep(.presenca-linha:has(.presenca-acao:is(:hover, :focus-visible)) .presenca-nome) {
        color: var(--color-primary);
    }

    :deep(.presenca-linha:has(.presenca-acao:is(:hover, :focus-visible)) .presenca-avatar) {
        box-shadow: 0 0 0 2px color-mix(in oklab, var(--color-primary) 45%, transparent);
    }
</style>