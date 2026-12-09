<script setup>
    import { ref } from 'vue';
    import { RouterLink, useRouter } from 'vue-router';
    import {
        KeyRound,
        Eye,
        EyeOff,
        ArrowRight,
        Loader2,
        AlertCircle,
        Sun,
        Moon,
        ShieldCheck,
        ListTodo,
        BookOpen,
        Trophy,
        CheckCircle2,
        Clock,
        FileText,
        FolderOpen,
        Crown
    } from '@lucide/vue';
    import { supabase } from '@/lib/supabase';
    import { useTheme } from '@/composables/useTheme';

    import Logo from '@/assets/svg/logo.svg';

    const router = useRouter();
    const { isDark } = useTheme();

    const codigo = ref('');
    const mostrarCodigo = ref(false);
    const erro = ref('');
    const carregando = ref(false);

    // Controle da previa interativa no painel institucional (desktop)
    const abaPrevia = ref('atividades');

    const alternarTema = () => {
        isDark.value = !isDark.value;
    };

    const handleLogin = async () => {
        const codigoLimpo = codigo.value.trim();
        if (!codigoLimpo || carregando.value) return;

        carregando.value = true;
        erro.value = '';

        try {
            const { data, error } = await supabase.functions.invoke('login', {
                body: { codigo: codigoLimpo }
            });

            if (error || !data?.token) throw error;

            sessionStorage.setItem('token_acesso', data.token);
            sessionStorage.setItem('tipo_usuario', data.tipo);

            if (data.usuario?.nome) {
                sessionStorage.setItem('nome_usuario', data.usuario.nome);
            } else if (data.token) {
                // Fallback seguro para UTF-8 caso precise ler o JWT
                try {
                    const base64Url = data.token.split('.')[1];
                    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
                    const jsonString = decodeURIComponent(
                        atob(base64)
                            .split('')
                            .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
                            .join('')
                    );
                    const payload = JSON.parse(jsonString);

                    if (payload?.nome) {
                        sessionStorage.setItem('nome_usuario', payload.nome);
                    }
                } catch (e) {
                    console.error('Erro ao decodificar token no login:', e);
                }
            }

            const rotasIniciais = {
                aluno: '/aluno/painel',
                professor: '/professor/presenca',
                secretaria: '/secretaria/dashboard',
                admin: '/admin'
            };

            router.push(rotasIniciais[data.tipo] || '/login');
        } catch (e) {
            erro.value = 'Código inválido ou inativo.';
        } finally {
            carregando.value = false;
        }
    };
</script>

<template>
    <div class="min-h-screen min-h-dvh grid grid-cols-1 lg:grid-cols-12 bg-background text-foreground transition-colors">
        <!-- Painel Esquerdo: Apresentacao Institucional (sempre escuro no desktop) -->
        <aside class="login-showcase hidden lg:flex lg:col-span-7 relative flex-col justify-between overflow-hidden px-10 xl:px-14 py-9 text-white select-none">
            <!-- Cabecalho do Painel -->
            <div class="relative z-10 flex items-center justify-between gap-4">
                <div class="flex items-center gap-3">
                    <img
                        :src="Logo"
                        alt="Logo NexoZ"
                        class="h-10 w-10 rounded-xl object-contain shrink-0"
                    />
                    <div class="leading-tight">
                        <p class="text-sm font-bold tracking-tight text-white">
                            NexoZ
                        </p>
                        <p class="text-xs text-slate-400">
                            Plataforma educacional
                        </p>
                    </div>
                </div>

                <div class="login-pill inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium text-slate-300">
                    <span class="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
                    <span>Acesso exclusivo</span>
                </div>
            </div>

            <!-- Conteudo Central: Chamada + Previa Interativa -->
            <div class="relative z-10 my-auto py-8 space-y-7 max-w-xl">
                <div class="space-y-3">
                    <h2 class="text-3xl xl:text-[2.5rem] font-bold tracking-tight text-white leading-[1.15]">
                        Atividades, materiais e progresso em um só lugar.
                    </h2>
                    <p class="text-sm xl:text-[15px] text-slate-400 leading-relaxed max-w-md">
                        Acompanhe seus cursos, pratique atividades com pontuação e acesse suas apostilas sem distrações.
                    </p>
                </div>

                <!-- Janela de Previa do Sistema (sem backdrop-blur para melhor desempenho) -->
                <div class="login-preview-card rounded-2xl p-4">
                    <!-- Barra superior da janela -->
                    <div class="login-divider-bottom flex items-center justify-between gap-3 pb-3.5 mb-3.5">
                        <div class="flex items-center gap-1.5">
                            <span class="login-dot h-2.5 w-2.5 rounded-full"></span>
                            <span class="login-dot h-2.5 w-2.5 rounded-full"></span>
                            <span class="login-dot h-2.5 w-2.5 rounded-full"></span>
                        </div>

                        <div class="login-tabs inline-flex items-center rounded-lg p-0.5 text-[11px]">
                            <button
                                type="button"
                                @click="abaPrevia = 'atividades'"
                                class="rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer"
                                :class="
                                    abaPrevia === 'atividades'
                                        ? 'bg-blue-600 text-white'
                                        : 'text-slate-400 hover:text-slate-200'
                                "
                            >
                                Atividades
                            </button>
                            <button
                                type="button"
                                @click="abaPrevia = 'materiais'"
                                class="rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer"
                                :class="
                                    abaPrevia === 'materiais'
                                        ? 'bg-blue-600 text-white'
                                        : 'text-slate-400 hover:text-slate-200'
                                "
                            >
                                Materiais
                            </button>
                            <button
                                type="button"
                                @click="abaPrevia = 'ranking'"
                                class="rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer"
                                :class="
                                    abaPrevia === 'ranking'
                                        ? 'bg-blue-600 text-white'
                                        : 'text-slate-400 hover:text-slate-200'
                                "
                            >
                                Ranking
                            </button>
                        </div>
                    </div>

                    <!-- Aba 1: Atividades -->
                    <div v-if="abaPrevia === 'atividades'" class="grid grid-cols-12 gap-3">
                        <div class="login-subcard col-span-6 rounded-xl p-3.5 space-y-3">
                            <div class="flex items-center justify-between gap-2">
                                <span class="text-xs font-semibold text-slate-200 truncate">
                                    Windows 11
                                </span>
                                <span class="text-[11px] font-semibold text-blue-400 tabular-nums">
                                    75%
                                </span>
                            </div>

                            <div class="login-progress-track h-1.5 w-full rounded-full overflow-hidden">
                                <div class="h-full w-3/4 rounded-full bg-blue-500"></div>
                            </div>

                            <div class="space-y-2 pt-0.5 text-[11px]">
                                <div class="flex items-center gap-2 text-slate-300">
                                    <CheckCircle2 class="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                                    <span class="truncate">Exercício Aula 01</span>
                                </div>
                                <div class="flex items-center gap-2 text-slate-300">
                                    <CheckCircle2 class="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                                    <span class="truncate">Exercício Aula 02</span>
                                </div>
                                <div class="flex items-center gap-2 text-amber-300">
                                    <Clock class="h-3.5 w-3.5 shrink-0" />
                                    <span class="truncate">Revisão Prática</span>
                                </div>
                            </div>
                        </div>

                        <div class="login-subcard col-span-6 rounded-xl p-3.5 flex flex-col justify-between gap-3">
                            <div class="space-y-1.5">
                                <div class="flex items-center justify-between gap-2">
                                    <span class="text-xs font-semibold text-slate-200 truncate">
                                        Revisão Prática
                                    </span>
                                    <span class="text-[11px] font-semibold text-emerald-400 tabular-nums shrink-0">
                                        +50 pts
                                    </span>
                                </div>
                                <p class="text-[11px] text-slate-400">
                                    Material pronto para prática e validação com o professor.
                                </p>
                            </div>

                            <div class="space-y-1.5">
                                <div class="login-accent-blue flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-blue-200">
                                    <span class="inline-flex items-center gap-1.5">
                                        <FileText class="h-3.5 w-3.5" />
                                        Abrir PDF
                                    </span>
                                    <ArrowRight class="h-3 w-3 opacity-80" />
                                </div>
                                <div class="login-subtle-btn rounded-lg px-2.5 py-1.5 text-[11px] text-slate-400 text-center">
                                    Validar conclusão
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Aba 2: Materiais -->
                    <div v-else-if="abaPrevia === 'materiais'" class="grid grid-cols-12 gap-3">
                        <div class="login-subcard col-span-6 rounded-xl p-3.5 space-y-2.5">
                            <div class="flex items-center gap-2 text-xs font-semibold text-slate-200">
                                <FileText class="h-3.5 w-3.5 text-blue-400 shrink-0" />
                                <span>Apostilas</span>
                            </div>
                            <div class="space-y-1.5 text-[11px]">
                                <div class="login-item flex items-center justify-between rounded-lg px-2.5 py-2 text-slate-300">
                                    <span class="truncate">Digitação</span>
                                    <span class="text-[10px] text-slate-400 shrink-0">Drive</span>
                                </div>
                                <div class="login-item flex items-center justify-between rounded-lg px-2.5 py-2 text-slate-300">
                                    <span class="truncate">Introdução V4</span>
                                    <span class="text-[10px] text-slate-400 shrink-0">Mega</span>
                                </div>
                            </div>
                        </div>

                        <div class="login-subcard col-span-6 rounded-xl p-3.5 space-y-2.5">
                            <div class="flex items-center gap-2 text-xs font-semibold text-slate-200">
                                <FolderOpen class="h-3.5 w-3.5 text-blue-400 shrink-0" />
                                <span>Auxiliares</span>
                            </div>
                            <div class="space-y-1.5 text-[11px]">
                                <div class="login-item flex items-center justify-between rounded-lg px-2.5 py-2 text-slate-300">
                                    <span class="truncate">Excel Fundamental</span>
                                    <span class="text-[10px] text-slate-400 shrink-0">2 links</span>
                                </div>
                                <div class="login-item flex items-center justify-between rounded-lg px-2.5 py-2 text-slate-300">
                                    <span class="truncate">Word V2</span>
                                    <span class="text-[10px] text-slate-400 shrink-0">2 links</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Aba 3: Ranking -->
                    <div v-else class="grid grid-cols-12 gap-3">
                        <div class="login-subcard col-span-7 rounded-xl p-3.5 space-y-2">
                            <div class="flex items-center justify-between text-xs font-semibold text-slate-200 pb-0.5">
                                <span>Top do mês</span>
                                <span class="text-[10px] font-medium text-amber-400">Em disputa</span>
                            </div>
                            <div class="space-y-1.5 text-[11px]">
                                <div class="login-accent-amber flex items-center justify-between rounded-lg px-2.5 py-1.5">
                                    <span class="inline-flex items-center gap-1.5 font-semibold text-amber-300">
                                        <Crown class="h-3.5 w-3.5" />
                                        1º lugar
                                    </span>
                                    <span class="font-bold text-white tabular-nums">340 pts</span>
                                </div>
                                <div class="login-accent-blue flex items-center justify-between rounded-lg px-2.5 py-1.5">
                                    <span class="font-semibold text-blue-200">2º Você</span>
                                    <span class="font-bold text-white tabular-nums">295 pts</span>
                                </div>
                                <div class="login-item flex items-center justify-between rounded-lg px-2.5 py-1.5 text-slate-300">
                                    <span>3º lugar</span>
                                    <span class="font-semibold tabular-nums">260 pts</span>
                                </div>
                            </div>
                        </div>

                        <div class="login-subcard col-span-5 rounded-xl p-3.5 flex flex-col justify-between">
                            <div class="space-y-1">
                                <span class="text-[11px] text-slate-400">Pontuação mensal</span>
                                <p class="text-xl font-bold text-white tabular-nums">295 pts</p>
                            </div>
                            <div class="login-pill rounded-lg px-2.5 py-2 text-[11px] text-slate-300">
                                Faltam <strong class="text-white">+46 pts</strong> para alcançar a liderança.
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Rodape: 3 Pilares -->
            <div class="login-divider-top relative z-10 grid grid-cols-3 gap-6 pt-6">
                <div class="space-y-1.5">
                    <div class="flex items-center gap-2 text-xs font-semibold text-white">
                        <ListTodo class="h-3.5 w-3.5 text-blue-400 shrink-0" />
                        <span>Atividades</span>
                    </div>
                    <p class="text-[11px] text-slate-400 leading-relaxed">
                        Exercícios por módulo com validação presencial ou remota.
                    </p>
                </div>

                <div class="space-y-1.5">
                    <div class="flex items-center gap-2 text-xs font-semibold text-white">
                        <BookOpen class="h-3.5 w-3.5 text-blue-400 shrink-0" />
                        <span>Materiais</span>
                    </div>
                    <p class="text-[11px] text-slate-400 leading-relaxed">
                        Apostilas e arquivos auxiliares organizados por curso.
                    </p>
                </div>

                <div class="space-y-1.5">
                    <div class="flex items-center gap-2 text-xs font-semibold text-white">
                        <Trophy class="h-3.5 w-3.5 text-blue-400 shrink-0" />
                        <span>Ranking</span>
                    </div>
                    <p class="text-[11px] text-slate-400 leading-relaxed">
                        Pontuação mensal e geral para incentivar a prática contínua.
                    </p>
                </div>
            </div>
        </aside>

        <!-- Painel Direito: Formulario de Acesso -->
        <main class="lg:col-span-5 relative flex flex-col justify-between min-h-screen min-h-dvh px-5 py-6 sm:px-10 sm:py-8">
            <!-- Topo: Logo no mobile + Botao de Tema -->
            <div class="flex items-center justify-between lg:justify-end gap-3">
                <div class="flex lg:hidden items-center gap-2.5">
                    <img
                        :src="Logo"
                        alt="Logo NexoZ"
                        class="h-8 w-8 rounded-lg object-contain shrink-0"
                    />
                    <span class="text-sm font-bold tracking-tight text-foreground">
                        NexoZ
                    </span>
                </div>

                <button
                    type="button"
                    @click="alternarTema"
                    :aria-label="isDark ? 'Ativar tema claro' : 'Ativar tema escuro'"
                    class="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shadow-xs cursor-pointer"
                >
                    <Sun v-if="isDark" class="h-4 w-4" />
                    <Moon v-else class="h-4 w-4" />
                </button>
            </div>

            <!-- Centro: Formulario -->
            <div class="w-full max-w-[380px] mx-auto my-auto py-8 space-y-6">
                <div class="space-y-2">
                    <p class="text-[11px] font-semibold uppercase tracking-wider text-primary">
                        Portal de Acesso
                    </p>
                    <h1 class="text-2xl sm:text-[28px] font-bold tracking-tight text-foreground leading-tight">
                        Bem-vindo de volta
                    </h1>
                    <p class="text-sm text-muted-foreground leading-relaxed">
                        Informe seu código individual para acessar seu ambiente.
                    </p>
                </div>

                <form @submit.prevent="handleLogin" class="space-y-4">
                    <!-- Campo do Codigo -->
                    <div class="space-y-1.5">
                        <label
                            for="codigo-input"
                            class="block text-xs font-semibold text-foreground"
                        >
                            Código de acesso
                        </label>
                        <div class="relative">
                            <KeyRound class="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                            <input
                                id="codigo-input"
                                v-model="codigo"
                                :type="mostrarCodigo ? 'text' : 'password'"
                                placeholder="Digite seu código"
                                required
                                autocomplete="off"
                                autocapitalize="off"
                                spellcheck="false"
                                :disabled="carregando"
                                class="w-full h-11 pl-10 pr-10 rounded-lg border border-border bg-background text-foreground text-sm font-medium placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary transition-all disabled:opacity-60"
                            />
                            <button
                                type="button"
                                @click="mostrarCodigo = !mostrarCodigo"
                                :aria-label="mostrarCodigo ? 'Ocultar código' : 'Mostrar código'"
                                :disabled="carregando"
                                class="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:text-foreground transition-colors cursor-pointer disabled:pointer-events-none"
                            >
                                <EyeOff v-if="mostrarCodigo" class="h-4 w-4" />
                                <Eye v-else class="h-4 w-4" />
                            </button>
                        </div>
                    </div>

                    <!-- Alerta de Erro -->
                    <div
                        v-if="erro"
                        role="alert"
                        class="flex items-center gap-2.5 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-400"
                    >
                        <AlertCircle class="h-4 w-4 shrink-0" />
                        <span>{{ erro }}</span>
                    </div>

                    <!-- Botao Entrar -->
                    <button
                        type="submit"
                        :disabled="carregando || !codigo.trim()"
                        class="w-full h-11 rounded-lg bg-primary text-primary-foreground text-sm font-semibold flex items-center justify-center gap-2 shadow-xs hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-50 disabled:pointer-events-none"
                    >
                        <Loader2 v-if="carregando" class="h-4 w-4 animate-spin" />
                        <span>{{ carregando ? 'Validando acesso...' : 'Entrar no ambiente' }}</span>
                        <ArrowRight v-if="!carregando" class="h-4 w-4" />
                    </button>
                </form>

                <!-- Acesso discreto para pratica da primeira aula -->
                <p class="text-center text-xs text-muted-foreground pt-1">
                    Primeira aula?
                    <RouterLink
                        to="/primeira-aula"
                        class="ml-1 font-medium text-foreground/85 hover:text-primary underline underline-offset-4 transition-colors"
                    >
                        Praticar mouse e teclado
                    </RouterLink>
                </p>
            </div>

            <!-- Rodape discreto -->
            <div class="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground text-center">
                <ShieldCheck class="h-3.5 w-3.5 text-primary shrink-0" />
                <span>Ambiente exclusivo · Acesso por código individual</span>
            </div>
        </main>
    </div>
</template>

<style scoped>
    .login-showcase {
        background-color: #060a14;
        background-image:
            radial-gradient(circle at 0% 0%, rgba(37, 99, 235, 0.28) 0%, rgba(37, 99, 235, 0) 48%),
            radial-gradient(circle at 90% 100%, rgba(79, 70, 229, 0.22) 0%, rgba(79, 70, 229, 0) 48%),
            linear-gradient(to right, rgba(255, 255, 255, 0.05) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255, 255, 255, 0.05) 1px, transparent 1px);
        background-size: 100% 100%, 100% 100%, 40px 40px, 40px 40px;
        background-repeat: no-repeat, no-repeat, repeat, repeat;
        border-right: 1px solid rgba(255, 255, 255, 0.1);
    }

    .login-pill {
        background-color: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.12);
    }

    .login-preview-card {
        background-color: rgba(15, 23, 42, 0.72);
        border: 1px solid rgba(255, 255, 255, 0.11);
        box-shadow: 0 20px 40px -18px rgba(0, 0, 0, 0.65);
    }

    .login-subcard {
        background-color: rgba(255, 255, 255, 0.025);
        border: 1px solid rgba(255, 255, 255, 0.08);
    }

    .login-tabs {
        background-color: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(255, 255, 255, 0.08);
    }

    .login-item {
        background-color: rgba(255, 255, 255, 0.04);
    }

    .login-subtle-btn {
        background-color: rgba(255, 255, 255, 0.025);
        border: 1px solid rgba(255, 255, 255, 0.09);
    }

    .login-accent-blue {
        background-color: rgba(59, 130, 246, 0.16);
        border: 1px solid rgba(96, 165, 250, 0.32);
    }

    .login-accent-amber {
        background-color: rgba(245, 158, 11, 0.12);
        border: 1px solid rgba(245, 158, 11, 0.24);
    }

    .login-progress-track {
        background-color: rgba(255, 255, 255, 0.12);
    }

    .login-dot {
        background-color: rgba(255, 255, 255, 0.18);
    }

    .login-divider-bottom {
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }

    .login-divider-top {
        border-top: 1px solid rgba(255, 255, 255, 0.1);
    }
</style>