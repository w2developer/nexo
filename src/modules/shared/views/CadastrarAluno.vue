<script setup>
    import { ref, computed, onMounted } from 'vue';
    import { useRouter } from 'vue-router';
    import { supabase } from '@/lib/supabase';
    import { UserPlus, RotateCcw, Loader2 } from '@lucide/vue';
    import { toast } from '@/composables/useToast';
    import { formatarNome } from '@/utils/formatters';

    import Button from '@/components/ui/Button.vue';
    import Card from '@/components/ui/Card.vue';
    import CardContent from '@/components/ui/CardContent.vue';
    import FormGroup from '@/components/ui/FormGroup.vue';
    import Input from '@/components/ui/Input.vue';
    import Switch from '@/components/ui/Switch.vue';
    import Avatar from '@/components/ui/Avatar.vue';

    const router = useRouter();

    const salvando = ref(false);
    const irParaMatricula = ref(true);
    const tipoUsuario = ref(null);

    const form = ref({
        nome: '',
        codigo: '',
        ativo: true
    });

    const podeLimpar = computed(() => {
        return Boolean(form.value.nome.trim() || form.value.codigo.trim() || !form.value.ativo);
    });

    const limparFormulario = () => {
        form.value = {
            nome: '',
            codigo: '',
            ativo: true
        };
    };

    // Salva o aluno no banco e redireciona conforme o fluxo escolhido
    const cadastrarAluno = async () => {
        if (salvando.value) return;

        const nomeLimpo = form.value.nome.trim();
        const codigoLimpo = form.value.codigo.trim();

        if (!nomeLimpo || !codigoLimpo) {
            toast.error('Atenção', 'Nome e código do aluno são obrigatórios.');
            return;
        }

        salvando.value = true;
        try {
            const { data: novoAluno, error } = await supabase
                .from('aluno')
                .insert([{
                    nome: nomeLimpo,
                    codigo: codigoLimpo,
                    ativo: form.value.ativo
                }])
                .select()
                .single();

            if (error) {
                if (error.code === '23505') {
                    toast.error('Código em uso', 'Já existe um aluno cadastrado com este código.');
                    return;
                }
                throw error;
            }

            if (irParaMatricula.value && novoAluno?.id) {
                toast.success('Sucesso', 'Aluno cadastrado! Selecione o curso para matrícula.');
                router.push(`/${tipoUsuario.value}/nova-matricula/${novoAluno.id}`);
            } else {
                toast.success('Sucesso', 'Aluno cadastrado com sucesso!');
                limparFormulario();
            }
        } catch (err) {
            console.error('Erro ao cadastrar aluno:', err);
            toast.error('Erro', 'Não foi possível cadastrar o aluno.');
        } finally {
            salvando.value = false;
        }
    };

    onMounted(() => {
        const sessionUsuario = sessionStorage.getItem('tipo_usuario');

        if (sessionUsuario !== null) {
            tipoUsuario.value = sessionUsuario;
        }
    });
</script>

<template>
    <div class="w-full space-y-5 pb-12">
        <!-- Cabecalho Limpo da Pagina -->
        <div class="space-y-1">
            <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                Cadastrar Aluno
            </h1>
            <p class="text-xs sm:text-sm text-muted-foreground">
                Preencha os dados básicos para criar o cadastro e o código de acesso.
            </p>
        </div>

        <!-- Formulario Consolidado -->
        <Card class="overflow-hidden">
            <!-- Faixa de Pre-visualizacao -->
            <div class="flex items-center justify-between gap-3 px-4 py-4 sm:px-6 border-b border-border bg-muted/25">
                <div class="flex items-center gap-3 min-w-0">
                    <Avatar :name="form.nome.trim() || 'Novo Aluno'" class="shrink-0" />
                    <div class="min-w-0">
                        <p class="font-bold text-sm sm:text-base text-foreground leading-tight truncate">
                            {{ form.nome.trim() ? formatarNome(form.nome) : 'Novo Aluno' }}
                        </p>
                        <p class="text-xs text-muted-foreground mt-0.5 truncate tabular-nums">
                            Código:
                            <span class="font-mono">{{ form.codigo.trim() || 'Não definido' }}</span>
                        </p>
                    </div>
                </div>

                <span
                    class="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shrink-0 transition-colors"
                    :class="
                        form.ativo
                            ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                            : 'border-border bg-muted text-muted-foreground'
                    "
                >
                    {{ form.ativo ? 'Ativo' : 'Inativo' }}
                </span>
            </div>

            <form @submit.prevent="cadastrarAluno">
                <CardContent class="p-4 sm:p-6">
                    <!-- Dados Principais -->
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
                        <div class="sm:col-span-2 lg:col-span-6">
                            <FormGroup label="Nome Completo *" id="cad-nome">
                                <Input
                                    id="cad-nome"
                                    v-model="form.nome"
                                    placeholder="Digite o nome completo do aluno..."
                                    autocomplete="off"
                                    :disabled="salvando"
                                />
                            </FormGroup>
                        </div>

                        <div class="sm:col-span-1 lg:col-span-3">
                            <FormGroup label="Código de Acesso *" id="cad-codigo">
                                <Input
                                    id="cad-codigo"
                                    v-model="form.codigo"
                                    placeholder="Ex: 001234"
                                    autocomplete="off"
                                    :disabled="salvando"
                                />
                            </FormGroup>
                        </div>

                        <div class="sm:col-span-1 lg:col-span-3">
                            <FormGroup label="Status do Cadastro" id="cad-status">
                                <div class="flex items-center justify-between gap-3 h-10 px-3 rounded-md border border-border bg-muted/40">
                                    <label
                                        for="switch-cad-ativo"
                                        class="text-sm font-medium cursor-pointer select-none transition-colors"
                                        :class="form.ativo ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground'"
                                    >
                                        {{ form.ativo ? 'Aluno Ativo' : 'Aluno Inativo' }}
                                    </label>
                                    <Switch
                                        id="switch-cad-ativo"
                                        variant="emerald"
                                        v-model="form.ativo"
                                        :disabled="salvando"
                                    />
                                </div>
                            </FormGroup>
                        </div>
                    </div>
                </CardContent>

                <!-- Rodape: Fluxo Pos-Cadastro + Botoes de Acao -->
                <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 px-4 py-4 sm:px-6 border-t border-border bg-muted/20">
                    <div class="flex items-start sm:items-center gap-3 min-w-0">
                        <Switch
                            id="switch-ir-matricula"
                            v-model="irParaMatricula"
                            :disabled="salvando"
                            class="shrink-0 mt-0.5 sm:mt-0"
                        />
                        <div class="space-y-0.5 min-w-0">
                            <label
                                for="switch-ir-matricula"
                                class="block text-sm font-semibold text-foreground cursor-pointer select-none leading-tight"
                            >
                                Vincular matrícula em seguida
                            </label>
                            <p class="text-xs text-muted-foreground leading-snug">
                                Redireciona automaticamente para Nova Matrícula após salvar.
                            </p>
                        </div>
                    </div>

                    <div class="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 shrink-0">
                        <Button
                            type="button"
                            variant="ghost"
                            class="w-full sm:w-auto"
                            :disabled="salvando || !podeLimpar"
                            @click="limparFormulario"
                        >
                            <RotateCcw class="w-4 h-4 mr-1.5" />
                            Limpar
                        </Button>

                        <Button
                            type="submit"
                            variant="default"
                            class="w-full sm:w-auto"
                            :disabled="salvando"
                        >
                            <Loader2 v-if="salvando" class="w-4 h-4 mr-1.5 animate-spin" />
                            <UserPlus v-else class="w-4 h-4 mr-1.5" />
                            {{ salvando ? 'Cadastrando...' : (irParaMatricula ? 'Cadastrar e Matricular' : 'Cadastrar Aluno') }}
                        </Button>
                    </div>
                </div>
            </form>
        </Card>
    </div>
</template>