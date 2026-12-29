<script setup>
import { cn } from '../../utils/cn';

const props = defineProps({
    class: { type: [String, Array, Object], default: '' }
});
</script>

<template>
    <div
        role="tablist"
        :class="
            cn(
                'inline-flex h-10 max-w-full items-center justify-center overflow-x-auto rounded-md bg-muted p-1 text-muted-foreground',
                props.class
            )
        "
    >
        <slot />
    </div>
</template>
