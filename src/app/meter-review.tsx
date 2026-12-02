"use client";

import { useCallback, useState, type Dispatch, type FormEvent, type SetStateAction } from "react";
import "./meter-review.css";

type MeterDecision =
  | { status: "pending" | "accepted" }
  | { status: "declined"; sharedPhoto: File };

export type MeterReview = {
  renterPhoto: File | null;
  landlordPhoto: File | null;
  decision: MeterDecision;
};

export const initialMeterReview: MeterReview = {
  renterPhoto: null,
  landlordPhoto: null,
  decision: { status: "pending" },
};

const renterMeterHref = "#workflow/renter/meter";

function MeterPhoto({ photo, label }: { photo: File; label: string }) {
  const attachPreview = useCallback((node: HTMLImageElement | null) => {
    if (!node) return;
    const src = URL.createObjectURL(photo);
    node.src = src;
    return () => URL.revokeObjectURL(src);
  }, [photo]);

  return (
    <figure className="pe-meter-photo">
      <figcaption>{label}</figcaption>
      {/* eslint-disable-next-line @next/next/no-img-element -- The preview is a local File, rendered directly in the browser. */}
      <img ref={attachPreview} alt={label} />
    </figure>
  );
}

export function RenterMeterReviewNotice({ review, period }: { review: MeterReview; period: string }) {
  if (review.decision.status !== "declined") return null;

  return (
    <section className="pe-meter-review-notice" aria-labelledby="meter-review-title">
      <div>
        <h2 id="meter-review-title">Meter photo declined</h2>
        <p>{period} · Your landlord shared this photo for you to check. Compare it with your meter and submit a new photo.</p>
        <a href={renterMeterHref}>Submit a new meter photo</a>
      </div>
      <MeterPhoto photo={review.decision.sharedPhoto} label="Landlord meter photo" />
    </section>
  );
}

type MeterPhotosProps = {
  isRenter: boolean;
  review: MeterReview;
  setReview: Dispatch<SetStateAction<MeterReview>>;
};

export function MeterPhotos({ isRenter, review, setReview }: MeterPhotosProps) {
  const [error, setError] = useState("");
  const ownPhoto = isRenter ? review.renterPhoto : review.landlordPhoto;
  const renterPhoto = review.renterPhoto;
  const status = review.decision.status;
  const canReview = renterPhoto !== null && status === "pending";
  const canUpload = !isRenter || status !== "accepted";
  const uploadLabel = isRenter ? "Renter meter photo" : "Landlord meter photo";

  function submitPhoto(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const photo = new FormData(form).get("meter-photo");
    if (!(photo instanceof File) || !photo.size || !photo.type.startsWith("image/")) {
      setError("Choose an image file of the meter.");
      return;
    }

    setReview((current) => {
      if (!isRenter) return { ...current, landlordPhoto: photo };
      if (current.decision.status === "accepted") return current;
      return { ...current, renterPhoto: photo, decision: { status: "pending" } };
    });
    setError("");
    form.reset();
  }

  function decide(next: "accepted" | "declined") {
    setReview((current) => {
      if (isRenter || !current.renterPhoto || current.decision.status !== "pending") return current;
      if (next === "accepted") return { ...current, decision: { status: "accepted" } };
      if (!current.landlordPhoto) return current;
      return { ...current, decision: { status: "declined", sharedPhoto: current.landlordPhoto } };
    });
  }

  return (
    <>
      <p className="wf-kicker">ELECTRICITY</p>
      <h2>{isRenter ? "Your meter photo" : "Review meter photos"}</h2>
      {renterPhoto && (
        <p className="pe-meter-status" data-status={status} role="status">
          {status === "accepted" ? "Renter photo accepted" : status === "declined" ? "Renter photo declined" : "Renter photo awaiting review"}
        </p>
      )}
      <div className="wf-meter-grid pe-meter-previews">
        {isRenter ? (
          <>
            {ownPhoto && <MeterPhoto photo={ownPhoto} label="Your submitted photo" />}
            {review.decision.status === "declined" && <MeterPhoto photo={review.decision.sharedPhoto} label="Landlord meter photo" />}
          </>
        ) : (
          <>
            {renterPhoto ? <MeterPhoto photo={renterPhoto} label="Renter meter photo" /> : <p className="pe-meter-empty">The renter hasn’t submitted a photo yet.</p>}
            {ownPhoto && <MeterPhoto photo={ownPhoto} label="Your meter photo" />}
          </>
        )}
      </div>
      {canUpload && (
        <form className="pe-meter-upload" onSubmit={submitPhoto}>
          <label className="wf-upload">
            <strong>{uploadLabel}</strong>
            <span>Choose a clear image of the meter.</span>
            <input type="file" name="meter-photo" accept="image/*" required aria-label={uploadLabel} onChange={() => setError("")} />
          </label>
          {error && <p className="pe-meter-error" role="alert">{error}</p>}
          <button className="wf-button" type="submit">
            {isRenter ? (ownPhoto ? "Submit replacement photo" : "Submit meter photo") : (ownPhoto ? "Replace meter photo" : "Save meter photo")}
          </button>
        </form>
      )}
      {!isRenter && canReview && (
        <div className="pe-meter-decision">
          {!ownPhoto && <p>Save your meter photo to decline and share it with the renter.</p>}
          <div className="pe-meter-actions">
            <button type="button" className="wf-button" onClick={() => decide("accepted")}>Accept renter photo</button>
            <button type="button" className="pe-meter-decline" onClick={() => decide("declined")} disabled={!ownPhoto}>Decline and share photo</button>
          </div>
        </div>
      )}
      <div className="wf-tip">
        <strong>Previous reading · 2,862 units</strong>
        <span>The previous accepted reading will be carried forward from the last bill.</span>
      </div>
      <p className="wf-footnote">Photos and decisions are available in this preview until you refresh.</p>
    </>
  );
}
