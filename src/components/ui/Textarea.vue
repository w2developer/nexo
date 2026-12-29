<script setup>
import { cn } from '../../utils/cn';

// Gerencia v-model
const modelValue = defineModel({ type: [String, Number], default: '' });

const props = defineProps({
    class: { type: [String, Array, Object], default: '' },
    disabled: { type: Boolean, default: false },
    error: { type: Boolean, default: false }
});
</script>

<template>
    <textarea
        v-model="modelValue"
        :disabled="props.disabled"
        :aria-invalid="props.error || undefined"
        :class="
            cn(
                'flex min-h-[80px] w-full rounded-md border bg-transparent px-3 py-2 text-base sm:text-sm shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50',
                props.error
                    ? 'border-destructive focus-visible:ring-destructive/40'
                    : 'border-border focus-visible:ring-ring/40 focus-visible:border-ring',
                props.class
            )
        "
    />
</template>
