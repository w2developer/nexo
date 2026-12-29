<script setup>
import { cn } from '../../utils/cn';

// Gerencia v-model bidirecionalmente
const modelValue = defineModel({ type: [String, Number], default: '' });

const props = defineProps({
    type: { type: String, default: 'text' },
    class: { type: [String, Array, Object], default: '' },
    disabled: { type: Boolean, default: false },
    error: { type: Boolean, default: false }
});
</script>

<template>
    <input
        v-model="modelValue"
        :type="props.type"
        :disabled="props.disabled"
        :aria-invalid="props.error || undefined"
        :class="
            cn(
                'flex h-9 w-full rounded-md border bg-transparent px-3 py-1 text-base sm:text-sm shadow-xs transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50 cursor-text',
                props.error
                    ? 'border-destructive focus-visible:ring-destructive/40'
                    : 'border-border focus-visible:ring-ring/40 focus-visible:border-ring',
                props.class
            )
        "
    />
</template>
