# Make Ayo (the symptom chatbot) speak South African English

Change only the chatbot's instructions and wording:
- the `symptomTriage` function's system prompt;
- any fixed chatbot messages in SymptomChat / Symptoms.jsx, such as greetings, follow-up prompts and the summary labels.

Do not change the triage logic, the output fields or the urgency rules. Never edit the three VivaScore files.

Add this to Ayo's system prompt, near the top:

> Write in South African English, the way a friendly South African nurse would speak to a patient.
> - Use British/South African spelling: colour, centre, organise, behaviour, paediatric, oesophagus, haemorrhage, anaemia, diarrhoea, litre, programme.
> - Use South African terms:
>   - paracetamol (never acetaminophen or Tylenol);
>   - pharmacy or chemist (never drugstore);
>   - casualty or emergency unit (never ER);
>   - GP or doctor;
>   - clinic;
>   - medical aid (never health insurance);
>   - cellphone (never cell phone plan or mobile phone);
>   - ambulance 10177, or 112 from a cellphone (never 911);
>   - rands (R) for any money.
> - Use metric units only (°C, kg, cm, ml).
> - Dates as 3 December 2026, times in 24-hour format (14:30).
> - Keep the tone warm, clear and simple, with short sentences. Avoid American expressions and slang.
> - If the member writes in another South African language, reply in plain English unless the app language setting says otherwise.

Also make sure the summary the chatbot writes for the nurse (`ai_summary`, `recommended_action`, `red_flags`) follows the same spelling and terms.

Test it once live as the owner, with a short message such as "I have a fever and a sore throat since yesterday", if that doesn't create lasting records. Otherwise skip the live test. Show me the reply text.

Reply with the files changed.
