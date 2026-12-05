<script setup>
    import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
    import { supabase } from '@/lib/supabase';
    import { useRouter } from 'vue-router';
    import { MoreVertical, UserPen, ClipboardClock, SquareCheck, Trash2, CopyPlus } from '@lucide/vue';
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
    import { toast } from '@/composables/useToast';

    import Avatar from '@/components/ui/Avatar.vue';
    import Button from '@/components/ui/Button.vue';
    import Card from '@/components/ui/Card.vue';
    import CardHeader from '@/components/ui/CardHeader.vue';
    import CardContent from '@/components/ui/CardContent.vue';
    import Dropdown from '@/components/ui/Dropdown.vue';
    import FormGroup from '@/components/ui/FormGroup.vue';
    import Input from '@/components/ui/Input.vue';
    import Select from '@/components/ui/Select.vue';
    import Switch from '@/components/ui/Switch.vue';
    import Table from '@/components/ui/Table.vue';
    import TableHeader from '@/components/ui/TableHeader.vue';
    import TableHead from '@/components/ui/TableHead.vue';
    import TableCell from '@/components/ui/TableCell.vue';
    import TableBody from '@/components/ui/TableBody.vue';
    import TableRow from '@/components/ui/TableRow.vue';
    import Tooltip from '@/components/ui/Tooltip.vue';

    import ModalConcluirAluno from '../components/ModalConcluirAluno.vue';
    import ModalExcluirAluno from '@/modules/shared/components/ModalExcluirAluno.vue';

    const STORAGE_KEY_REORGANIZAR = 'presenca_reorganizar_lista';
    const STORAGE_KEY_NOMES_MAIUSCULOS = 'presenca_nomes_maiusculos';

    const obterPreferenciaBooleana = (chave, padrao) => {
        try {
            const valorSalvo = localStorage.getItem(chave);
            if (valorSalvo === null) return padrao;
            return valorSalvo === 'true';
        } catch {
            return padrao;
        }
    };

    const router = useRouter();

    const irParaNovaMatricula = (item) => {
        router.push(`/professor/nova-matricula/${item.aluno_id}`);
    };

    const irParaEditarAluno = (item) => {
        router.push(`/professor/editar-aluno/${item.aluno_id}?matricula=${item.id}`);
    };

    const alunos = ref([]);
    const carregandoAlunos = ref(true);
    const erroAlunos = ref(false);
    const presencasConfirmadas = ref([]);
    const reorganizarLista = ref(obterPreferenciaBooleana(STORAGE_KEY_REORGANIZAR, true));
    const nomesMaiusculos = ref(obterPreferenciaBooleana(STORAGE_KEY_NOMES_MAIUSCULOS, false));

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

    watch(reorganizarLista, (novoValor) => {
        try {
            localStorage.setItem(STORAGE_KEY_REORGANIZAR, String(novoValor));
        } catch (err) {
            console.error('Erro ao salvar preferência de reorganização:', err);
        }
    });

    watch(nomesMaiusculos, (novoValor) => {
        try {
            localStorage.setItem(STORAGE_KEY_NOMES_MAIUSCULOS, String(novoValor));
        } catch (err) {
            console.error('Erro ao salvar preferência de nomes em maiúsculo:', err);
        }
    });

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

    // Verifica se existem registros de contato antes de confirmar a presença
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

    // Persiste a marcação ou remoção da presença no banco com atualização otimista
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
        if (novoTurno && horasFiltradas.value.length > 0) horaSelecionada.value = horasFiltradas.value[0].value;
        else horaSelecionada.value = null;
    });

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
            if (reorganizarLista.value) {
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

    const buscarAlunos = async (silencioso = false) => {
        try {
            if (!silencioso) carregandoAlunos.value = true;

            const { data, error: supabaseError } = await supabase
                .from('matricula')
                .select('*, aluno(*), curso(*), registro_presenca(data_presenca)')
                .eq('situacao', 'cursando');

            if (supabaseError) throw supabaseError;

            alunos.value = data;
            const dataHojeString = getHojeString();

            presencasConfirmadas.value = data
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
    <div class="space-y-6">
        <Card>
            <CardHeader class="p-4 font-bold text-xl border-b border-border text-foreground">
                <h2>Filtros e Pesquisa</h2>
            </CardHeader>
            <CardContent class="p-4">
                <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <FormGroup label="Buscar Aluno" id="pesquisa">
                        <Input v-model="termoPesquisa" placeholder="Digite o nome..." />
                    </FormGroup>
                    <FormGroup label="Selecionar Turno" id="turno">
                        <Select v-model="turnoSelecionado" :options="turnos" placeholder="Todos" />
                    </FormGroup>
                    <FormGroup label="Selecionar Dia" id="dia">
                        <Select v-model="diaSelecionando" :options="diaSemana" placeholder="Todos" />
                    </FormGroup>
                    <FormGroup label="Selecionar Hora" id="hora">
                        <Select v-model="horaSelecionada" :options="horasFiltradas" placeholder="Todas" />
                    </FormGroup>
                </div>
            </CardContent>
        </Card>

        <Card class="min-h-[100dvh] flex flex-col">
            <CardHeader class="flex flex-row items-center justify-between gap-4 p-4 font-bold text-xl border-b border-border text-foreground">
                <h2>Marcar Presença ({{ presentesNoFiltro }})</h2>

                <div class="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
                    <div class="flex items-center gap-2">
                        <label
                            for="switch-nomes-maiusculos"
                            class="text-sm font-medium text-muted-foreground cursor-pointer select-none"
                        >
                            Nomes em maiúsculo
                        </label>
                        <Switch id="switch-nomes-maiusculos" v-model="nomesMaiusculos" />
                    </div>

                    <span class="hidden sm:block h-4 w-px bg-border" aria-hidden="true" />

                    <div class="flex items-center gap-2">
                        <label
                            for="switch-reorganizar"
                            class="text-sm font-medium text-muted-foreground cursor-pointer select-none"
                        >
                            Reorganizar lista
                        </label>
                        <Switch id="switch-reorganizar" v-model="reorganizarLista" />
                    </div>
                </div>
            </CardHeader>

            <div v-if="carregandoAlunos" class="p-8 text-center text-muted-foreground">
                Carregando dados...
            </div>

            <div v-else-if="erroAlunos" class="p-8 text-center text-red-500 dark:text-red-400">
                Erro ao buscar dados: {{ erroAlunos }}
            </div>

            <CardContent v-else class="p-0 flex-1">
                <div class="min-h-[300px]">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead class="pl-4">Aluno</TableHead>
                                <TableHead class="text-center hidden min-[550px]:table-cell">Previsão de Término</TableHead>
                                <TableHead class="text-center hidden min-[550px]:table-cell">Última Presença</TableHead>
                                <TableHead class="text-end pr-4">Ações</TableHead>
                            </TableRow>
                        </TableHeader>

                        <TableBody>
                            <TransitionGroup name="list">
                                <TableRow
                                    v-for="item in alunosListagem"
                                    :key="item.id"
                                    class="presenca-linha align-middle transition-[background-color,opacity] duration-200"
                                    :class="{'opacity-60 bg-muted/60': presencasConfirmadas.includes(item.id)}"
                                >
                                    <TableCell class="presenca-celula-aluno pl-4 py-3 transition-shadow duration-200">
                                        <div class="flex items-center gap-3">
                                            <Avatar
                                                :name="item.aluno?.nome"
                                                class="presenca-avatar transition-shadow duration-200"
                                            />
                                            <div class="flex flex-col">
                                                <span
                                                    class="presenca-nome font-medium text-foreground transition-colors duration-200"
                                                    :class="{ uppercase: nomesMaiusculos }"
                                                >
                                                    {{ formatarNome(item.aluno?.nome) }}
                                                </span>
                                                <span class="text-xs text-muted-foreground truncate max-w-[200px] md:max-w-[300px]">
                                                    {{ item.curso?.nome || 'Curso não informado' }}
                                                </span>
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

                                    <TableCell class="pr-4 py-2">
                                        <div class="flex items-center justify-end gap-2">
                                            <Button
                                                v-if="item.ead !== true"
                                                size="sm"
                                                :variant="presencasConfirmadas.includes(item.id) ? 'outline' : 'default'"
                                                class="presenca-acao"
                                                @click="iniciarTogglePresenca(item)"
                                            >
                                                {{ presencasConfirmadas.includes(item.id) ? 'Desfazer' : 'Presença' }}
                                            </Button>

                                            <Dropdown>
                                                <template #trigger>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        aria-label="Mais ações"
                                                        title="Mais ações"
                                                        class="presenca-acao bg-background border border-border text-foreground hover:bg-muted px-2 rounded-md transition-colors shadow-sm"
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
                                                        @click="$router.push(`/professor/horarios/${item.id}`)"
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

                <div v-if="alunosListagem.length === 0" class="p-8 text-center text-muted-foreground border-t border-border">
                    Nenhum aluno encontrado para os filtros atuais.
                </div>
            </CardContent>
        </Card>
        <br>
        <br>
        <br>
        <br>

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
                    O aluno <strong :class="{ uppercase: nomesMaiusculos }">{{ formatarNome(matriculaParaLimparContato?.aluno?.nome) }}</strong>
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

<style>
    .list-move {
        transition: transform 0.4s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .presenca-linha:has(.presenca-acao:is(:hover, :focus-visible)) {
        background-color: color-mix(in oklab, var(--color-primary) 10%, transparent);
        opacity: 1;
    }

    .dark .presenca-linha:has(.presenca-acao:is(:hover, :focus-visible)) {
        background-color: color-mix(in oklab, var(--color-primary) 18%, transparent);
    }

    .presenca-linha:has(.presenca-acao:is(:hover, :focus-visible)) .presenca-celula-aluno {
        box-shadow: inset 4px 0 0 0 var(--color-primary);
    }

    .presenca-linha:has(.presenca-acao:is(:hover, :focus-visible)) .presenca-nome {
        color: var(--color-primary);
    }

    .presenca-linha:has(.presenca-acao:is(:hover, :focus-visible)) .presenca-avatar {
        box-shadow: 0 0 0 2px color-mix(in oklab, var(--color-primary) 45%, transparent);
    }
</style>