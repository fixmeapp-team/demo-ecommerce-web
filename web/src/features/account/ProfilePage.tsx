import { useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import type { User } from "@/shared/api/contract-models";
import { ActionButton, ButtonLink } from "@/shared/components/ActionButton";
import { NoticeMessage } from "@/shared/components/NoticeMessage";
import { PageHeading } from "@/shared/components/PageHeading";
import { showToast } from "@/shared/components/toast-store";
import { showFormProblem } from "@/shared/form/show-form-problem";
import { useLanguage } from "@/shared/language/use-language";
import { signOut, useCurrentUser, useUpdateProfile } from "./account-api";
import { makePersonBody, makePersonValues, PERSON_FIELDS, type PersonValues } from "./account-form";
import { PersonFields } from "./PersonFields";

/** Inside `RequireSignIn`, so the user is loaded. */
export function ProfilePage() {
  const { texts } = useLanguage();
  const navigate = useNavigate();
  const { currentUser } = useCurrentUser();
  if (currentUser === undefined) return null;
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeading title={texts.account.profile}>
        <div className="flex flex-wrap gap-3">
          <ButtonLink look="secondary" to="/orders">
            {texts.order.listTitle}
          </ButtonLink>
          <ActionButton
            look="secondary"
            onClick={async () => {
              // Leave first: this page would ask to sign in again.
              await navigate("/");
              signOut();
            }}
          >
            {texts.account.signOut}
          </ActionButton>
        </div>
      </PageHeading>
      <p className="mb-4">
        <span className="font-medium">{texts.account.email}:</span> {currentUser.email}
      </p>
      <ProfileForm key={currentUser.id} currentUser={currentUser} />
    </div>
  );
}

type ProfileFormProps = { currentUser: User };

function ProfileForm({ currentUser }: ProfileFormProps) {
  const { texts } = useLanguage();
  const updateProfile = useUpdateProfile();
  const { register, handleSubmit, setError, reset, formState } = useForm<PersonValues>({
    defaultValues: makePersonValues(currentUser),
  });

  const sendForm = handleSubmit(async (personValues) => {
    try {
      const changedUser = await updateProfile.mutateAsync(makePersonBody(personValues));
      reset(makePersonValues(changedUser));
      showToast(texts.account.profileSaved);
    } catch (thrownError) {
      showFormProblem(thrownError, { setError, fieldNames: PERSON_FIELDS, texts });
    }
  });

  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={sendForm}>
      {formState.errors.root?.formProblem && (
        <NoticeMessage tone="danger">{formState.errors.root.formProblem.message}</NoticeMessage>
      )}
      <PersonFields fieldErrors={formState.errors} register={register} />
      <ActionButton className="self-start" isBusy={formState.isSubmitting} type="submit">
        {texts.form.save}
      </ActionButton>
    </form>
  );
}
