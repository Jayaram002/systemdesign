import * as React from 'react';
import {cva, type VariantProps} from 'class-variance-authority';
import {clsx, type ClassValue} from 'clsx';
import {twMerge} from 'tailwind-merge';
const variants=cva('btn',{variants:{variant:{default:'btn-primary',outline:'btn-outline',ghost:'btn-ghost'},size:{default:'',sm:'btn-small'}},defaultVariants:{variant:'default',size:'default'}});
export function cn(...inputs:ClassValue[]){return twMerge(clsx(inputs));}
export const Button=React.forwardRef<HTMLButtonElement,React.ComponentProps<'button'>&VariantProps<typeof variants>>(function Button({className,variant,size,...props},ref){return <button type="button" {...props} ref={ref} className={cn(variants({variant,size}),className)}/>;});
