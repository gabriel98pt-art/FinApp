// O `tsc` do movel também lê os originais web de `../src` (`authStore.ts`,
// `dev/demoAtivo.ts`) que usam `import.meta.env`. O Metro troca-os por
// substitutos, por isso isto só serve para o tipo; nunca corre no Hermes.
interface ImportMeta {
  readonly env: { readonly DEV: boolean };
}
