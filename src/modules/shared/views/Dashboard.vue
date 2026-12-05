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
    import CardHeader from '@/components/ui/CardHeader.vue';
    import CardContent from '@/components/ui/CardContent.vue';
    import Button from '@/components/ui/Button.vue';
    import Avatar from '@/components/ui/Avatar.vue';
    import Input from '@/components/ui/Input.vue';
    import FormGroup from '@/components/ui/FormGroup.vue';
    import Modal from '@/components/ui/Modal.vue';
    import ModalConcluirAluno from '@/modules/professor/components/ModalConcluirAluno.vue';

    import DashboardAbaFaltantes from '@/modules/shared/components/dashboard/DashboardAbaFaltantes.vue';
    import DashboardAbaPrazos from '@/modules/shared/components/dashboard/DashboardAbaPrazos.vue';
    import DashboardAbaCertificados from '@/modules/shared/components/dashboard/DashboardAbaCertificados.vue';

    const ABAS_VALIDAS = new Set(['faltantes', 'prazos', 'certificados']);

    const router = useRouter();
    const route = useRoute();

    const basePath = computed(() => {
        return route.path.startsWith('/secretaria') ? '/secretaria' : '/professor';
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
        abaAtiva.value = novaAba;
        if (route.query.aba !== novaAba) {
            router.replace({ query: { ...route.query, aba: novaAba } });
        }
    };

    // Filtra a fila ativa pela busca
    const itensExibidos = computed(() => {
        const termo = termoPesquisa.value.toLowerCase().trim();
        let base = [];

        if (abaAtiva.value === 'faltantes') base = listaFaltantes.value;
        else if (abaAtiva.value === 'prazos') base = listaPrazos.value;
        else if (abaAtiva.value === 'certificados') base = listaCertificados.value;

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
    <div class="space-y-6">
        <!-- Cards de Resumo (KPIs) -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <!-- Card 1: Faltantes -->
            <Card
                class="cursor-pointer transition-all hover:shadow-md border-2"
                :class="abaAtiva === 'faltantes' ? 'border-rose-500 bg-rose-500/10' : 'border-transparent'"
                @click="selecionarAba('faltantes')"
            >
                <CardContent class="p-4 flex items-center justify-between">
                    <div>
                        <p class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Faltantes (+14 dias)
                        </p>
                        <p class="text-2xl font-bold text-foreground mt-1 tabular-nums">
                            {{ listaFaltantes.length }}
                        </p>
                        <span class="text-xs text-rose-600 dark:text-rose-400 font-medium">
                            Precisam de acompanhamento
                        </span>
                    </div>
                    <div class="p-3 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400">
                        <AlertTriangle class="w-6 h-6" />
                    </div>
                </CardContent>
            </Card>

            <!-- Card 2: Reta Final -->
            <Card
                class="cursor-pointer transition-all hover:shadow-md border-2"
                :class="abaAtiva === 'prazos' ? 'border-amber-500 bg-amber-500/10' : 'border-transparent'"
                @click="selecionarAba('prazos')"
            >
                <CardContent class="p-4 flex items-center justify-between">
                    <div>
                        <p class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Reta Final (≤ 30 dias)
                        </p>
                        <p class="text-2xl font-bold text-foreground mt-1 tabular-nums">
                            {{ listaPrazos.length }}
                        </p>
                        <span class="text-xs text-amber-600 dark:text-amber-400 font-medium">
                            Previsão de término
                        </span>
                    </div>
                    <div class="p-3 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                        <Clock class="w-6 h-6" />
                    </div>
                </CardContent>
            </Card>

            <!-- Card 3: Certificados -->
            <Card
                class="cursor-pointer transition-all hover:shadow-md border-2"
                :class="abaAtiva === 'certificados' ? 'border-indigo-500 bg-indigo-500/10' : 'border-transparent'"
                @click="selecionarAba('certificados')"
            >
                <CardContent class="p-4 flex items-center justify-between">
                    <div>
                        <p class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Certificados Pendentes
                        </p>
                        <p class="text-2xl font-bold text-foreground mt-1 tabular-nums">
                            {{ listaCertificados.length }}
                        </p>
                        <span class="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                            Aguardando emissão/entrega
                        </span>
                    </div>
                    <div class="p-3 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                        <Award class="w-6 h-6" />
                    </div>
                </CardContent>
            </Card>

            <!-- Card 4: Total Ativos -->
            <Card class="border-2 border-transparent">
                <CardContent class="p-4 flex items-center justify-between">
                    <div>
                        <p class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Matrículas Ativas
                        </p>
                        <p class="text-2xl font-bold text-foreground mt-1 tabular-nums">
                            {{ totalCursando }}
                        </p>
                        <span class="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                            Alunos cursando atualmente
                        </span>
                    </div>
                    <div class="p-3 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                        <Users class="w-6 h-6" />
                    </div>
                </CardContent>
            </Card>
        </div>

        <!-- Painel da Fila Selecionada -->
        <Card class="min-h-[60dvh] flex flex-col">
            <CardHeader class="p-4 border-b border-border flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div class="flex flex-wrap items-center gap-2">
                    <Button
                        size="sm"
                        :variant="abaAtiva === 'faltantes' ? 'default' : 'outline'"
                        @click="selecionarAba('faltantes')"
                    >
                        Faltantes ({{ listaFaltantes.length }})
                    </Button>
                    <Button
                        size="sm"
                        :variant="abaAtiva === 'prazos' ? 'default' : 'outline'"
                        @click="selecionarAba('prazos')"
                    >
                        Reta Final ({{ listaPrazos.length }})
                    </Button>
                    <Button
                        size="sm"
                        :variant="abaAtiva === 'certificados' ? 'default' : 'outline'"
                        @click="selecionarAba('certificados')"
                    >
                        Certificados ({{ listaCertificados.length }})
                    </Button>
                </div>

                <div class="relative w-full md:w-72">
                    <Search class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                        v-model="termoPesquisa"
                        placeholder="Filtrar por aluno ou curso..."
                        class="pl-9 h-9 text-sm"
                    />
                </div>
            </CardHeader>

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

            <div v-if="carregando" class="p-12 text-center text-muted-foreground">
                Carregando pendências da secretaria...
            </div>

            <div v-else-if="itensExibidos.length === 0" class="p-12 text-center text-muted-foreground">
                Nenhuma pendência encontrada nesta categoria.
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