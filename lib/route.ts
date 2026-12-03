import { createElement, type ComponentType, type ReactNode } from "react";
import type { Metadata } from "@/lib/head";

// A page module in routes/: the Next.js page it was, with its metadata, its static params and its component.
export type RouteModule<P> = {
  default: ComponentType<{ params: Promise<P> }>;
  metadata?: Metadata;
  generateMetadata?: (props: { params: Promise<P> }) => Promise<Metadata>;
  generateStaticParams?: () => P[] | Promise<P[]>;
};

export async function routeMetadata<P>(route: RouteModule<P>, params: P): Promise<Metadata | undefined> {
  return route.generateMetadata ? route.generateMetadata({ params: Promise.resolve(params) }) : route.metadata;
}

export function routeElement<P>(route: RouteModule<P>, params: P): ReactNode {
  return createElement(route.default, { params: Promise.resolve(params) });
}

export async function routeParams<P>(route: RouteModule<P>): Promise<P[]> {
  return (await route.generateStaticParams?.()) ?? [];
}
