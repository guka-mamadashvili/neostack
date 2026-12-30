'use client';

import * as Primitive from '@radix-ui/react-tabs';
import type {ComponentProps} from 'react';
import {clsx} from 'clsx';

export const Tabs=Primitive.Root;
export const TabsContent=Primitive.Content;
export function TabsList({className,...props}:ComponentProps<typeof Primitive.List>) {
  return <Primitive.List className={clsx('tabs-list',className)} {...props}/>;
}
export function TabsTrigger({className,...props}:ComponentProps<typeof Primitive.Trigger>) {
  return <Primitive.Trigger className={clsx('tabs-trigger',className)} {...props}/>;
}
