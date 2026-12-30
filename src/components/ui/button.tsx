import type {ComponentProps} from 'react';
import {Slot} from '@radix-ui/react-slot';
import {cva,type VariantProps} from 'class-variance-authority';
import {clsx} from 'clsx';

const buttonVariants=cva('button',{variants:{variant:{default:'button-red',outline:'button-outline',quiet:'button-quiet'}},defaultVariants:{variant:'default'}});
export function Button({className,variant,asChild, ...props}:ComponentProps<'button'>&VariantProps<typeof buttonVariants>&{asChild?:boolean}) {
  const Component=asChild?Slot:'button';
  return <Component className={clsx(buttonVariants({variant}),className)} {...props}/>;
}
