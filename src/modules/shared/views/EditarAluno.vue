<script setup>
    import { ref, onMounted, watch } from 'vue';
    import { useRoute, useRouter } from 'vue-router';
    import { supabase } from '@/lib/supabase';
    import { ArrowLeft, Save, Calendar, Clock, ChevronRight, History, CopyPlus, Trash, AlertTriangle, Loader2 } from '@lucide/vue';
    import { toast } from '@/composables/useToast';
    import { formatarNome, capitalizar, getBadgeVariantMatricula } from '@/utils/formatters';

    import Button from '@/components/ui/Button.vue';
    import Card from '@/components/ui/Card.vue';
    import CardHeader from '@/components/ui/CardHeader.vue';
    import CardContent from '@/components/ui/CardContent.vue';
    import FormGroup from '@/components/ui/FormGroup.vue';
    import Input from '@/components/ui/Input.vue';
    import Select from '@/components/ui/Select.vue';
    import Switch from '@/components/ui/Switch.vue';
    import Badge from '@/components/ui/Badge.vue';
    import Avatar from '@/components/ui/Avatar.vue';
    import Modal from '@/components/ui/Modal.vue'; // <-- Necessário para o modal de exclusão

    const route = useRoute();
    const router = useRouter();
    const alunoId = route.params.id;

    // Estados
    const carregando = ref(true);
    const salvando = ref(false);
    const cursosOpcoes = ref([]);
    const matriculaExpandida = ref(null);
    const tipoUsuario = ref(null);

    // Estados para Exclusão de Matrícula (Regra Crítica)
    const modalExcluirAberto = ref(false);
    const matriculaParaExcluir = ref(null);
    const textoConfirmacaoExclusao = ref('');
    const excluindo = ref(false);

    const irParaNovaMatricula = (aluno) => {
        router.push(`/${tipoUsuario.value}/nova-matricula/${aluno}`);
    };

    // Dados do aluno
    const formAluno = ref({
        id: null,
        nome: '',
        codigo: '',
        ativo: true
    });

    // Matrículas e cópia original para comparar mudanças
    const matriculas = ref([]);
    const matriculasOriginais = ref({});

    const situacaoOpcoes = [
        { label: 'Aguardando', value: 'aguardando' },
        { label: 'Cursando', value: 'cursando' },
        { label: 'Concluído', value: 'concluido' },
        { label: 'Trancado', value: 'trancado' },
        { label: 'Cancelado', value: 'cancelado' }
    ];

    // Retorna a data local no formato YYYY-MM-DD
    const getDataHojeISO = () => {
        const hoje = new Date();
        const offset = hoje.getTimezoneOffset() * 60000;
        return new Date(hoje.getTime() - offset).toISOString().split('T')[0];
    };

    // Atualiza data de conclusão ao mudar situação da matrícula
    const aoAlterarSituacao = (mat, novaSituacao) => {
        mat.situacao = novaSituacao;
        mat.data_conclusao = novaSituacao === 'concluido' ? getDataHojeISO() : null;
    };

    // Sincroniza situação das matrículas ao alterar status do aluno
    watch(() => formAluno.value.ativo, (novoStatus) => {
        if (carregando.value) return;

        matriculas.value.forEach(mat => {
            if (mat.situacao !== 'cancelado' && mat.situacao !== 'concluido') {
                mat.situacao = novoStatus ? 'cursando' : 'trancado';
            }
        });
    });

    // Abre ou fecha a matrícula clicada
    const toggleMatricula = (id) => {
        matriculaExpandida.value = matriculaExpandida.value === id ? null : id;
    };

    // Retorna o nome do curso pelo ID selecionado
    const getNomeCurso = (cursoId) => {
        const encontrado = cursosOpcoes.value.find(c => c.value === Number(cursoId));
        return encontrado ? encontrado.label : 'Curso não selecionado';
    };

    // Conta horas definidas no JSONB
    const contarHorasMatricula = (horarioObj) => {
        if (!horarioObj || !Array.isArray(horarioObj.horario)) return 0;
        return horarioObj.horario.length;
    };

    // Busca cursos disponíveis
    const buscarCursos = async () => {
        try {
            const { data, error } = await supabase
                .from('curso')
                .select('id, nome')
                .order('nome');

            if (error) throw error;

            cursosOpcoes.value = data.map(c => ({
                label: c.nome,
                value: c.id
            }));
        } catch (err) {
            console.error("Erro ao carregar cursos:", err);
        }
    };

    // Busca dados do aluno, matrículas e presenças
    const carregarDados = async () => {
        carregando.value = true;
        try {
            const { data, error } = await supabase
                .from('aluno')
                .select(`
                    id, nome, codigo, ativo,
                    matricula (
                        id, curso_id, situacao, responsavel,
                        data_inicio, data_fim, data_conclusao, ead, horario,
                        registro_presenca (
                            id, data_presenca, criado_em
                        )
                    )
                `)
                .eq('id', alunoId)
                .single();

            if (error) throw error;

            formAluno.value = {
                id: data.id,
                nome: data.nome || '',
                codigo: data.codigo || '',
                ativo: Boolean(data.ativo)
            };

            // Ordena deixando 'cursando' no topo
            const listaOrdenada = (data.matricula || []).sort((a, b) => {
                if (a.situacao === 'cursando' && b.situacao !== 'cursando') return -1;
                if (a.situacao !== 'cursando' && b.situacao === 'cursando') return 1;
                return b.id - a.id;
            });

            matriculas.value = listaOrdenada.map(mat => {
                // Ordena presenças para pegar a mais recente
                const presencas = (mat.registro_presenca || []).sort((a, b) => {
                    return new Date(b.data_presenca) - new Date(a.data_presenca);
                });
                const ultimaPresenca = presencas[0] || null;

                const itemFormatado = {
                    id: mat.id,
                    curso_id: mat.curso_id,
                    situacao: mat.situacao || 'cursando',
                    responsavel: mat.responsavel || '',
                    data_inicio: mat.data_inicio ? mat.data_inicio.split('T')[0] : '',
                    data_fim: mat.data_fim ? mat.data_fim.split('T')[0] : '',
                    data_conclusao: mat.data_conclusao ? mat.data_conclusao.split('T')[0] : null,
                    ultima_presenca_id: ultimaPresenca ? ultimaPresenca.id : null,
                    ultima_presenca: ultimaPresenca ? ultimaPresenca.data_presenca.split('T')[0] : '',
                    ead: Boolean(mat.ead),
                    horario: mat.horario
                };

                // Guarda snapshot para salvar apenas o que foi editado
                matriculasOriginais.value[mat.id] = JSON.stringify(itemFormatado);
                return itemFormatado;
            });

            // Abre matrícula da query ou a única existente
            if (route.query.matricula) {
                matriculaExpandida.value = Number(route.query.matricula);
            } else if (matriculas.value.length === 1) {
                matriculaExpandida.value = matriculas.value[0].id;
            }
        } catch (err) {
            console.error("Erro ao carregar aluno:", err);
            toast.error("Erro", "Não foi possível carregar os dados do aluno.");
            router.back();
        } finally {
            carregando.value = false;
        }
    };

    // Salva aluno, matrículas modificadas e última presença
    const salvarAlteracoes = async () => {
        if (!formAluno.value.nome.trim() || !formAluno.value.codigo.trim()) {
            toast.error("Atenção", "Nome e código do aluno são obrigatórios.");
            return;
        }

        for (const mat of matriculas.value) {
            if (!mat.curso_id || !mat.data_inicio) {
                toast.error("Atenção", `Preencha o curso e data de início na matrícula #${mat.id}.`);
                matriculaExpandida.value = mat.id;
                return;
            }
        }

        salvando.value = true;
        try {
            // 1. Atualiza tabela aluno
            const { data: alunoAtualizado, error: erroAluno } = await supabase
                .from('aluno')
                .update({
                    nome: formAluno.value.nome.trim(),
                    codigo: formAluno.value.codigo.trim(),
                    ativo: formAluno.value.ativo
                })
                .eq('id', alunoId)
                .select();

            if (erroAluno) throw erroAluno;

            if (!alunoAtualizado?.length) {
                toast.error("Permissão negada", "O banco recusou a alteração (verifique o RLS).");
                return;
            }

            // 2. Filtra apenas matrículas modificadas
            const alteradas = matriculas.value.filter(
                mat => JSON.stringify(mat) !== matriculasOriginais.value[mat.id]
            );

            for (const mat of alteradas) {
                const original = JSON.parse(matriculasOriginais.value[mat.id]);

                // Mantém data editada se já era concluído, ou define hoje ao concluir
                const dataConclusaoFinal = mat.situacao === 'concluido'
                    ? (mat.data_conclusao || getDataHojeISO())
                    : null;

                const { error: erroMat } = await supabase
                    .from('matricula')
                    .update({
                        curso_id: Number(mat.curso_id),
                        situacao: mat.situacao,
                        responsavel: mat.responsavel?.trim() || null,
                        data_inicio: mat.data_inicio,
                        data_fim: mat.data_fim || null,
                        data_conclusao: dataConclusaoFinal,
                        ead: mat.ead
                    })
                    .eq('id', mat.id);

                if (erroMat) throw erroMat;

                // 3. Atualiza, insere ou remove a última presença se foi alterada
                if (mat.ultima_presenca !== original.ultima_presenca) {
                    if (mat.ultima_presenca_id && mat.ultima_presenca) {
                        const { error: erroPres } = await supabase
                            .from('registro_presenca')
                            .update({ data_presenca: mat.ultima_presenca })
                            .eq('id', mat.ultima_presenca_id);

                        if (erroPres) throw erroPres;
                    } else if (!mat.ultima_presenca_id && mat.ultima_presenca) {
                        const { error: erroPres } = await supabase
                            .from('registro_presenca')
                            .insert({
                                matricula_id: mat.id,
                                data_presenca: mat.ultima_presenca
                            });

                        if (erroPres) throw erroPres;
                    } else if (mat.ultima_presenca_id && !mat.ultima_presenca) {
                        const { error: erroPres } = await supabase
                            .from('registro_presenca')
                            .delete()
                            .eq('id', mat.ultima_presenca_id);

                        if (erroPres) throw erroPres;
                    }
                }
            }

            toast.success("Sucesso", "Dados atualizados com sucesso!");
            router.back();
        } catch (err) {
            console.error("Erro ao salvar:", err);
            toast.error("Erro", "Não foi possível salvar as alterações.");
        } finally {
            salvando.value = false;
        }
    };

    // ========================================================
    // LÓGICA DE EXCLUSÃO DE MATRÍCULA (AÇÃO CRÍTICA)
    // ========================================================
    
    // Abre o modal seguro e define qual matrícula será excluída
    const abrirModalExcluirMatricula = (mat) => {
        matriculaParaExcluir.value = mat;
        textoConfirmacaoExclusao.value = '';
        modalExcluirAberto.value = true;
    };

    // Valida se o usuário digitou a palavra correta e exclui
    const confirmarExclusaoMatricula = async () => {
        const cursoNome = getNomeCurso(matriculaParaExcluir.value.curso_id);
        const palavraChaveEsperada = cursoNome.toUpperCase();

        if (textoConfirmacaoExclusao.value.toUpperCase() !== palavraChaveEsperada) {
            toast.error("Verificação Falhou", `Digite "${palavraChaveEsperada}" para confirmar.`);
            return;
        }

        excluindo.value = true;
        try {
            // Exclui a matrícula e o Supabase cuida do resto (on delete cascade)
            const { error } = await supabase
                .from('matricula')
                .delete()
                .eq('id', matriculaParaExcluir.value.id);

            if (error) throw error;

            toast.success("Excluída", `A matrícula em ${cursoNome} foi removida com sucesso.`);
            
            // Remove a matrícula da tela sem precisar recarregar o banco
            matriculas.value = matriculas.value.filter(m => m.id !== matriculaParaExcluir.value.id);
            modalExcluirAberto.value = false;
            
        } catch (err) {
            console.error("Erro ao excluir matrícula:", err);
            toast.error("Erro", "Falha ao tentar excluir a matrícula.");
        } finally {
            excluindo.value = false;
        }
    };


    onMounted(() => {
        const sessionUsuario = sessionStorage.getItem('tipo_usuario');
        if (sessionUsuario !== null) {
            tipoUsuario.value = sessionUsuario;
        }

        buscarCursos();
        carregarDados();
    });
</script>

<template>
    <div class="space-y-6">
        <!-- Cabeçalho Responsivo -->
        <Card>
            <CardContent class="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div class="flex items-center gap-3 min-w-0 flex-1">
                    <Button variant="outline" size="sm" @click="router.back()" class="px-2.5 shrink-0 bg-background text-foreground border-border hover:bg-muted">
                        <ArrowLeft class="w-4 h-4" />
                    </Button>

                    <template v-if="!carregando">
                        <Avatar :name="formAluno.nome" class="shrink-0" />
                        <div class="min-w-0 flex-1">
                            <div class="flex items-center gap-2">
                                <h2 class="font-bold text-base sm:text-lg text-foreground leading-tight truncate">
                                    {{ formatarNome(formAluno.nome) || 'Aluno sem nome' }}
                                </h2>
                            </div>
                            <p class="text-xs text-muted-foreground truncate">
                                Código: {{ formAluno.codigo || '---' }}
                            </p>
                        </div>
                    </template>
                    <div v-else class="text-sm text-muted-foreground">Carregando dados...</div>
                </div>

                <div class="flex items-center justify-end gap-2 border-t sm:border-t-0 pt-3 sm:pt-0 border-border shrink-0">
                    <Button variant="ghost" size="sm" @click="router.back()" :disabled="salvando">
                        Cancelar
                    </Button>
                    <Button variant="default" size="sm" @click="salvarAlteracoes" :disabled="salvando || carregando">
                        <Save class="w-4 h-4 mr-1.5" />
                        {{ salvando ? 'Salvando...' : 'Salvar Alterações' }}
                    </Button>
                </div>
            </CardContent>
        </Card>

        <div v-if="carregando" class="p-12 text-center text-muted-foreground">
            Carregando informações do aluno...
        </div>

        <template v-else>
            <!-- Seção 1: Dados Cadastrais -->
            <Card>
                <CardHeader class="p-4 border-b border-border flex flex-row items-center gap-2">
                    <h3 class="font-bold text-base text-foreground">Dados Cadastrais</h3>
                </CardHeader>
                <CardContent class="p-4">
                    <div class="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
                        <div class="sm:col-span-6">
                            <FormGroup label="Nome Completo" id="aluno-nome">
                                <Input v-model="formAluno.nome" placeholder="Digite o nome do aluno..." />
                            </FormGroup>
                        </div>

                        <div class="sm:col-span-3">
                            <FormGroup label="Código de Acesso" id="aluno-codigo">
                                <Input v-model="formAluno.codigo" placeholder="Ex: AL12345" />
                            </FormGroup>
                        </div>

                        <div class="sm:col-span-3">
                            <FormGroup label="Status do Cadastro" id="aluno-status">
                                <div class="flex items-center gap-3 h-10 px-3 rounded-md border border-border bg-muted/50">
                                    <Switch 
                                        id="switch-ativo"
                                        variant="emerald"
                                        v-model="formAluno.ativo" 
                                    />
                                    <label 
                                        for="switch-ativo" 
                                        class="text-sm font-medium cursor-pointer select-none transition-colors"
                                        :class="formAluno.ativo ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground'"
                                    >
                                        {{ formAluno.ativo ? 'Aluno Ativo' : 'Aluno Inativo' }}
                                    </label>
                                </div>
                            </FormGroup>
                        </div>
                    </div>
                </CardContent>
            </Card>

            <!-- Seção 2: Lista Retrátil de Matrículas -->
            <Card class="overflow-hidden">
                <CardHeader class="p-4 border-b border-border flex flex-row items-center justify-between">
                    <div class="flex items-center gap-2">
                        <h3 class="font-bold text-base text-foreground">
                            Matrículas Vinculadas ({{ matriculas.length }})
                        </h3>
                    </div>
                    <Button
                        @click="irParaNovaMatricula(alunoId)"
                        variant="outline" size="sm"
                        class="flex gap-2"
                    >
                    <CopyPlus class="w-4 h-4" /> Nova Matrícula
                    </Button>
                </CardHeader>

                <div v-if="matriculas.length === 0" class="p-8 text-center text-muted-foreground">
                    Este aluno não possui matrículas cadastradas.
                </div>

                <div v-else class="flex flex-col">
                    <div 
                        v-for="mat in matriculas" 
                        :key="mat.id"
                        class="border-b border-border last:border-0 flex flex-col transition-colors"
                        :class="{'bg-muted/40': matriculaExpandida === mat.id}"
                    >
                        <!-- Cabeçalho Retrátil da Matrícula -->
                        <div 
                            class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 p-3.5 md:p-4 cursor-pointer hover:bg-muted/60 transition-colors"
                            @click="toggleMatricula(mat.id)"
                        >
                            <!-- Esquerda: Seta + Nome do Curso + Situação -->
                            <div class="flex items-center gap-3 min-w-0 flex-1">
                                <div 
                                    class="text-muted-foreground transition-transform duration-300 ease-in-out shrink-0"
                                    :class="{'rotate-90 text-primary': matriculaExpandida === mat.id}"
                                >
                                    <ChevronRight class="w-5 h-5" />
                                </div>

                                <div class="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2.5 min-w-0">
                                    <span class="font-bold text-foreground text-sm sm:text-base truncate">
                                        {{ getNomeCurso(mat.curso_id) }}
                                    </span>

                                    <div class="flex items-center gap-2">
                                        <Badge 
                                            :variant="getBadgeVariantMatricula(mat.situacao)"
                                            class="text-[10px] px-2 py-0"
                                            :class="mat.situacao === 'cursando' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30' : ''"
                                        >
                                            {{ capitalizar(mat.situacao) }}
                                        </Badge>
                                    </div>
                                </div>
                            </div>

                            <!-- Direita: Modalidade / Horas + Botões de Ação -->
                            <div class="flex flex-wrap items-center justify-end gap-2 pl-8 sm:pl-0 shrink-0" @click.stop>
                                <Badge v-if="mat.ead" variant="secondary" class="text-xs">
                                    EAD
                                </Badge>
                                <Badge variant="secondary" class="hidden sm:flex items-center gap-1 text-xs">
                                    <Clock class="w-3 h-3" />
                                    {{ contarHorasMatricula(mat.horario) }}h
                                </Badge>

                                <Button 
                                    size="sm" 
                                    variant="outline" 
                                    aria-label="Histórico de presenças"
                                    title="Histórico de presenças"
                                    class="bg-background text-foreground hover:bg-muted border-border h-8 px-2.5 text-xs"
                                    @click="router.push(`/${tipoUsuario}/presencas/${mat.id}`)"
                                >
                                    <History class="w-3.5 h-3.5 sm:mr-1.5" />
                                    <span class="hidden sm:inline">Presenças</span>
                                </Button>

                                <Button 
                                    size="sm" 
                                    variant="outline" 
                                    aria-label="Grade de horários"
                                    title="Grade de horários"
                                    class="bg-background text-foreground hover:bg-muted border-border h-8 px-2.5 text-xs"
                                    @click="router.push(`/${tipoUsuario}/horarios/${mat.id}`)"
                                >
                                    <Calendar class="w-3.5 h-3.5 sm:mr-1.5" />
                                    <span class="hidden sm:inline">Horários</span>
                                </Button>
                                
                                <!-- Botão de Excluir Matrícula (Com chamada Segura) -->
                                <Button 
                                    variant="destructive" 
                                    size="sm"
                                    aria-label="Excluir matrícula"
                                    title="Excluir matrícula"
                                    class="h-8 px-2.5"
                                    @click="abrirModalExcluirMatricula(mat)"
                                >
                                    <Trash class="w-3.5 h-3.5" />
                                </Button>
                            </div>
                        </div>

                        <!-- Corpo Expansível com os Inputs da Matrícula -->
                        <div 
                            class="grid transition-all duration-300 ease-in-out"
                            :class="matriculaExpandida === mat.id ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'"
                        >
                            <div class="overflow-hidden">
                                <div class="p-4 pt-2 pl-4 md:pl-12 bg-muted/30 border-t border-border">
                                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 bg-background p-4 rounded-lg border border-border shadow-sm">
                                        <FormGroup label="Curso" :id="`curso-${mat.id}`">
                                            <Select 
                                                v-model="mat.curso_id" 
                                                :options="cursosOpcoes" 
                                                placeholder="Selecione o curso" 
                                            />
                                        </FormGroup>

                                        <FormGroup label="Situação da Matrícula" :id="`situacao-${mat.id}`">
                                            <Select 
                                                :modelValue="mat.situacao"
                                                @update:modelValue="(val) => aoAlterarSituacao(mat, val)"
                                                :options="situacaoOpcoes" 
                                            />
                                        </FormGroup>

                                        <FormGroup label="Modalidade de Ensino" :id="`ead-${mat.id}`">
                                            <div class="flex items-center justify-between h-10 px-3 rounded-md border border-border bg-muted/50">
                                                <span 
                                                    class="text-sm cursor-pointer select-none transition-colors"
                                                    :class="!mat.ead ? 'font-semibold text-foreground' : 'text-muted-foreground'"
                                                    @click="mat.ead = false"
                                                >
                                                    Presencial
                                                </span>

                                                <Switch 
                                                    :id="`switch-ead-${mat.id}`"
                                                    v-model="mat.ead" 
                                                />

                                                <span 
                                                    class="text-sm cursor-pointer select-none transition-colors"
                                                    :class="mat.ead ? 'font-semibold text-indigo-600 dark:text-indigo-400' : 'text-muted-foreground'"
                                                    @click="mat.ead = true"
                                                >
                                                    EAD
                                                </span>
                                            </div>
                                        </FormGroup>

                                        <FormGroup label="Data de Início" :id="`inicio-${mat.id}`">
                                            <Input v-model="mat.data_inicio" type="date" />
                                        </FormGroup>

                                        <FormGroup label="Previsão de Término" :id="`fim-${mat.id}`">
                                            <Input v-model="mat.data_fim" type="date" />
                                        </FormGroup>

                                        <FormGroup v-if="mat.situacao === 'concluido'" label="Data de Conclusão" :id="`conclusao-${mat.id}`">
                                            <Input v-model="mat.data_conclusao" type="date" />
                                        </FormGroup>

                                        <FormGroup label="Última Presença" :id="`presenca-${mat.id}`">
                                            <Input v-model="mat.ultima_presenca" type="date" />
                                        </FormGroup>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </Card>
        </template>
        
        <!-- ========================================== -->
        <!-- MODAL DE EXCLUSÃO CRÍTICA DE MATRÍCULA -->
        <!-- ========================================== -->
        <Modal 
            v-model="modalExcluirAberto" 
            title="Exclusão de Matrícula (AÇÃO CRÍTICA)"
            size="sm"
        >
            <div class="space-y-4" v-if="matriculaParaExcluir">
                <div class="bg-rose-500/10 border border-rose-500/20 rounded-lg p-3 sm:p-4 flex items-start gap-3">
                    <AlertTriangle class="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    <div class="space-y-1">
                        <p class="text-sm font-semibold text-rose-700 dark:text-rose-400">
                            Exclusão Permanente
                        </p>
                        <p class="text-xs text-rose-600/90 dark:text-rose-400/80 leading-relaxed">
                            Ao excluir a matrícula no curso <strong>{{ getNomeCurso(matriculaParaExcluir.curso_id) }}</strong>, você também excluirá permanentemente todos os registros de presença, horários e acompanhamentos atrelados a ela.
                        </p>
                    </div>
                </div>

                <div class="space-y-3">
                    <label class="block text-sm font-medium text-foreground">
                        Para confirmar, digite o nome do curso em letras MAIÚSCULAS:
                    </label>

                    <div class="rounded-md border border-border bg-muted/50 px-3 py-2 text-xs font-mono font-bold text-foreground select-all">
                        {{ getNomeCurso(matriculaParaExcluir.curso_id).toUpperCase() }}
                    </div>
                    
                    <Input 
                        v-model="textoConfirmacaoExclusao"
                        placeholder="Digite o nome do curso aqui..."
                        :class="{'border-rose-500 ring-rose-500': textoConfirmacaoExclusao.length > 0 && textoConfirmacaoExclusao.toUpperCase() !== getNomeCurso(matriculaParaExcluir.curso_id).toUpperCase()}"
                        @keyup.enter="confirmarExclusaoMatricula"
                    />
                </div>
            </div>

            <template #footer>
                <Button variant="ghost" @click="modalExcluirAberto = false" :disabled="excluindo">
                    Cancelar
                </Button>
                
                <Button 
                    variant="destructive" 
                    @click="confirmarExclusaoMatricula" 
                    :disabled="excluindo || !matriculaParaExcluir || textoConfirmacaoExclusao.toUpperCase() !== getNomeCurso(matriculaParaExcluir.curso_id).toUpperCase()"
                >
                    <Loader2 v-if="excluindo" class="w-4 h-4 mr-2 animate-spin" />
                    <Trash v-else class="w-4 h-4 mr-2" />
                    Sim, Excluir Matrícula
                </Button>
            </template>
        </Modal>
        
    </div>
</template>