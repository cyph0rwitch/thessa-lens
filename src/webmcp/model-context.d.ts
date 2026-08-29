export {};

declare global {
  interface ModelContextToolExecutionContext {
    signal?: AbortSignal;
  }

  interface ModelContextToolDescriptor {
    name: string;
    title?: string;
    description: string;
    inputSchema?: Record<string, unknown>;
    annotations?: {
      readOnlyHint?: boolean;
      untrustedContentHint?: boolean;
    };
    execute: (
      input: unknown,
      context?: ModelContextToolExecutionContext,
    ) => unknown | Promise<unknown>;
  }

  interface ModelContext {
    registerTool(
      tool: ModelContextToolDescriptor,
      options?: { signal?: AbortSignal },
    ): Promise<void>;
  }

  interface Document {
    readonly modelContext?: ModelContext;
  }
}
