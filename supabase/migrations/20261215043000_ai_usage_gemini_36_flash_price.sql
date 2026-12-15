-- Backfill cost for gemini-3.6-flash calls logged without a price
-- ($0.75 in / $3.75 out per 1M tokens; price now in _shared/ai-usage.ts).
update public.ai_usage
   set cost_usd = (coalesce(input_tokens,0) * 0.75 + coalesce(output_tokens,0) * 3.75) / 1e6
 where model = 'gemini-3.6-flash' and cost_usd is null;
