<script setup>
import { ChevronRight, Home } from '@lucide/vue';
import { RouterLink, useRoute } from 'vue-router';

const route = useRoute();

defineProps({
    items: {
        type: Array,
        required: true
    },
    class: {
        type: String,
        default: 'mb-6 pb-2'
    }
});

// Intercepta IDs brutos caso alguma rota dinâmica não defina meta.breadcrumb
const formatarLabel = (label) => {
    if (!label) return '';

    const texto = String(label);
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(texto);
    const isNumero = /^\d+$/.test(texto);

    if (isUUID || isNumero) {
        const path = route.path.toLowerCase();

        if (path.includes('editar-aluno')) return 'Editar Aluno';
        if (path.includes('nova-matricula')) return 'Nova Matrícula';
        if (path.includes('horarios')) return 'Grade de Horários';
        if (path.includes('presencas')) return 'Histórico de Presenças';

        return 'Detalhes';
    }

    return texto;
};
</script>

<template>
    <nav
        :class="[
            'flex items-center text-sm text-muted-foreground overflow-x-auto whitespace-nowrap',
            $props.class
        ]"
        aria-label="Breadcrumb"
    >
        <ol class="flex items-center list-none m-0 p-0">
            <li
                v-for="(item, index) in items"
                :key="index"
                class="flex items-center"
            >
                <RouterLink
                    v-if="item.to && index < items.length - 1"
                    :to="item.to"
                    class="hover:text-foreground flex items-center transition-colors font-medium"
                >
                    <Home v-if="item.icon === 'home'" class="w-4 h-4 mr-1.5 shrink-0" />
                    {{ formatarLabel(item.label) }}
                </RouterLink>

                <span
                    v-else
                    aria-current="page"
                    class="text-foreground font-semibold flex items-center"
                >
                    <Home v-if="item.icon === 'home'" class="w-4 h-4 mr-1.5 shrink-0" />
                    {{ formatarLabel(item.label) }}
                </span>

                <ChevronRight
                    v-if="index < items.length - 1"
                    aria-hidden="true"
                    class="w-4 h-4 mx-2 text-muted-foreground/50 shrink-0"
                />
            </li>
        </ol>
    </nav>
</template>
