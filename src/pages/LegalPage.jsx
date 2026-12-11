import { Link, useParams } from "react-router-dom";
import PageIntro from "../components/PageIntro.jsx";

const policies = {
  confidentialite: {
    eyebrow: "CONFIDENTIALITÉ",
    title: "Vos données,",
    highlight: "vos choix.",
    intro: "Informations sur les données nécessaires aux comptes, profils et candidatures SiaSia.",
    sections: [
      ["Données utilisées", "SiaSia traite les informations saisies lors de la création du compte, les compétences, les préférences, les offres sauvegardées et les candidatures afin de faire fonctionner le service."],
      ["Accès au profil", "Les coordonnées et le profil d'un candidat sont communiqués au recruteur propriétaire d'une offre uniquement lorsque le candidat postule à cette offre."],
      ["Conservation et contrôle", "Les informations sont conservées dans la base de données de l'installation SiaSia. Vous pouvez corriger votre profil ou supprimer votre compte depuis les paramètres. Les obligations légales locales et la politique de sauvegarde de l'hébergeur peuvent influer sur les copies de sauvegarde."],
      ["Messagerie", "Les e-mails de compte et de recrutement sont envoyés par le serveur SMTP configuré par l'exploitant. Les identifiants de messagerie ne sont pas communiqués aux autres utilisateurs."],
    ],
  },
  conditions: {
    eyebrow: "CONDITIONS D'UTILISATION",
    title: "Un espace professionnel",
    highlight: "respectueux.",
    intro: "Règles essentielles pour utiliser SiaSia comme candidat ou recruteur.",
    sections: [
      ["Compte", "Les utilisateurs doivent fournir des informations exactes, garder leurs identifiants confidentiels et avoir au moins 18 ans."],
      ["Candidats", "Les candidatures sont partagées avec le recruteur qui a publié l'offre. Ne payez jamais pour postuler et vérifiez toute demande suspecte."],
      ["Recruteurs", "Les recruteurs sont responsables de l'exactitude de leurs offres, notes et messages. Ils ne peuvent consulter que les candidatures associées à leurs propres offres."],
      ["Utilisation loyale", "Il est interdit de publier des contenus illégaux, trompeurs, discriminatoires ou qui portent atteinte aux droits d'autrui. SiaSia peut retirer les contenus signalés selon les moyens de modération disponibles."],
    ],
  },
};

export default function LegalPage() {
  const { policy } = useParams();
  const content = policies[policy];
  if (!content) return null;

  return (
    <article className="legal-page page-wrap">
      <PageIntro eyebrow={content.eyebrow} title={content.title} highlight={content.highlight} description={content.intro} />
      <div className="legal-sections">
        {content.sections.map(([title, body]) => <section key={title}><h2>{title}</h2><p>{body}</p></section>)}
      </div>
      <Link className="text-link" to="/">Retour à l'accueil</Link>
    </article>
  );
}
