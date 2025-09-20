// @ts-ignore
import ovh from "ovh";
import dotenv from "dotenv";
dotenv.config();
const ovhClient = ovh({
  appKey: process.env.OVH_APP_KEY || "",
  appSecret: process.env.OVH_APP_SECRET || "",
  consumerKey: process.env.OVH_CONSUMER_KEY || "",
});

// // Basic usage with minimal/no TS definitions
// ovhClient.request(
//     'GET',
//     '/sms',
//     (err, serviceNames) => {
//         if (err) {
//             console.error('Error fetching SMS services:', err);
//             return;
//         }
//         if (!serviceNames || serviceNames.length === 0) {
//             console.warn('No SMS service found!');
//             return;
//         }
//         const serviceName = serviceNames[0];
//         console.log('My account SMS is', serviceName);
//
//         // Send an SMS
//         ovhClient.request(
//             'POST',
//             `/sms/${serviceName}/batches`,
//             {
//                 tag: 'MyTag',
//                 name: 'MyBatch',
//                 message: 'Hello World!',
//                 senderForResponse: false,
//                 to: ['+33781953385'],
//             },
//             (errSend, result) => {
//                 if (errSend) {
//                     console.error('Error sending SMS:', errSend);
//                 } else {
//                     console.log('SMS result:', result);
//                 }
//             }
//         );
//     }
// );

export default ovhClient;
