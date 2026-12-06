import { okResponse } from "@/lib/api-response";

export async function GET() {
  return okResponse(
    {
      status: "ok",
      service: "makiflow",
      timestamp: new Date().toISOString(),
      env: {
        supabaseConfigured: Boolean(
          process.env.NEXT_PUBLIC_SUPABASE_URL &&
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
        ),
        r2Configured: Boolean(
          process.env.R2_ACCOUNT_ID &&
            process.env.R2_ACCESS_KEY_ID &&
            process.env.R2_SECRET_ACCESS_KEY &&
            process.env.R2_BUCKET_NAME
        ),
        kieConfigured: Boolean(process.env.KIE_API_KEY),
      },
    },
    "MakiFlow API is healthy."
  );
}
