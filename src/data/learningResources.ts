// The checked resource list lives in the shared folder so the AI plan function can enforce it.
export { LEARNING_RESOURCES, resourcesFor, resourceById } from "../../supabase/functions/_shared/learningResources";
export type { LearningResource } from "../../supabase/functions/_shared/learningResources";
