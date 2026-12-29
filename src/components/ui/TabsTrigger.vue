<script setup>
import { inject } from 'vue';
import { cn } from '../../utils/cn';

const props = defineProps({
    value: { type: String, required: true },
    class: { type: [String, Array, Object], default: '' }
});

const activeTab = inject('activeTab');

// Atualiza a aba ativa ao clicar
const selectTab = () => {
    activeTab.value = props.value;
};
</script>

<template>
    <button
        type="button"
        role="tab"
        :aria-selected="activeTab === value"
        @click="selectTab"
        :class="
            cn(
                'inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
                activeTab === value
                    ? 'bg-background text-foreground shadow-sm'
                    : 'hover:bg-background/50 hover:text-foreground',
                props.class
            )
        "
    >
        <slot />
    </button>
</template>
