import { PredictionPage, type PredictionQuery } from "@/components/prediction-page";

export default async function Page({ searchParams }: { searchParams: Promise<PredictionQuery> }) {
  return <PredictionPage query={await searchParams} quick/>;
}
