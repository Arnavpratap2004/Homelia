// Web3Forms access keys identify a public form, not an account credential.
const accessKey = import.meta.env.VITE_WEB3FORMS_ACCESS_KEY || 'c8572849-db61-4485-be8b-0c9eb45913c4';

export async function sendInquiry(fields: Record<string, string>) {
    const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ...fields, access_key: accessKey, from_name: 'Homelia', botcheck: false }),
    });
    if (!response.ok || !(await response.json()).success) throw new Error('Inquiry could not be sent');
}
