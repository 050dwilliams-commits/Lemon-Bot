const {
Client,
GatewayIntentBits,
REST,
Routes,
SlashCommandBuilder
} = require("discord.js");

const TOKEN = "your_token_here";
const CLIENT_ID = "1481750102245904395";

const OWNER_ID = "1336460201825406987";
const LOG_CHANNEL_ID = "1481975180094869514";

const RANK_ROLES = {
"Test Subject": "ROLE_ID_TEST",
"Junior Researcher": "ROLE_ID_JUNIOR",
"Senior Researcher": "ROLE_ID_SENIOR",
"Head Scientist": "ROLE_ID_HEAD",
"LEMON ENTITY": "ROLE_ID_ENTITY"
};

const client = new Client({
intents:[
GatewayIntentBits.Guilds,
GatewayIntentBits.GuildMessages,
GatewayIntentBits.MessageContent,
GatewayIntentBits.GuildMembers
]
});

const userData = {};
const containedUsers = new Set();

let reactorPower = 0;
const REACTOR_LIMIT = 20;

let protocolActive = false;

let surveillanceActive = false;
let surveillanceLogs = [];

const spamTracker = {};


async function updateRankRole(member,data){

const rank = getRank(data);

const roleIds = Object.values(RANK_ROLES);

await member.roles.remove(roleIds).catch(()=>{});

const newRole = RANK_ROLES[rank];

if(newRole){
await member.roles.add(newRole).catch(()=>{});
}

}

function ownerOnly(interaction){
if(interaction.user.id !== OWNER_ID){
interaction.reply({content:"⛔ Unauthorized command.",ephemeral:true});
return false;
}
return true;
}



function getRank(data){

if(data.lemonLevel >= 1000) return "LEMON ENTITY";
if(data.lemons >= 500) return "Head Scientist";
if(data.lemons >= 200) return "Senior Researcher";
if(data.lemons >= 50) return "Junior Researcher";

return "Test Subject";

}



function scramble(text){

const words = text.split(" ");

for(let i=words.length-1;i>0;i--){

const j=Math.floor(Math.random()*(i+1));
[words[i],words[j]]=[words[j],words[i]];

}

return words.join(" ");

}



function checkMutation(data){

if(data.lemonLevel % 5 === 0 && data.lemonLevel !== 0){
data.mutated = true;
}

}



client.on("messageCreate",message=>{

if(message.author.bot) return;

const id = message.author.id;



/* minimum letters */

const letters = message.content.replace(/[^a-zA-Z]/g,"");

if(letters.length < 2){
message.delete().catch(()=>{});
return;
}



/* spam detector */

const now = Date.now();

if(!spamTracker[id]) spamTracker[id] = [];

spamTracker[id].push(now);

spamTracker[id] = spamTracker[id].filter(t=>now-t < 5000);

if(spamTracker[id].length > 5){
message.delete().catch(()=>{});
message.channel.send(`⚠ ${message.author.username} slow down.`);
return;
}



/* surveillance */

if(surveillanceActive){
surveillanceLogs.push(`[${message.author.tag}] ${message.content}`);
}



/* protocol lockdown */

if(protocolActive){
message.delete().catch(()=>{});
return;
}



/* containment */

if(containedUsers.has(id)){
message.delete().catch(()=>{});
return;
}



/* user init */

if(!userData[id]){

userData[id]={
lemons:0,
lemonLevel:0,
lastActive:Date.now(),
mutated:false
};

}

const data=userData[id];

data.lastActive=Date.now();
data.lemons++;
updateRankRole(message.member,data);



/* lemon reactor */

if(message.content.toLowerCase().includes("lemon") || message.content.includes("🍋")){

reactorPower++;

message.channel.send("⚡ Lemon reactor power increased.");

if(reactorPower >= REACTOR_LIMIT){

reactorPower = 0;

message.channel.send("☢ LEMON REACTOR OVERLOAD — lemon radiation released.");

for(const uid in userData){

const u=userData[uid];

if(Date.now()-u.lastActive < 30*60*1000){

u.lemonLevel++;
checkMutation(u);

const member = message.guild.members.cache.get(uid);
if(member){
updateRankRole(member,u);
}

}

}

}

}



/* mutation behavior */

if(data.mutated){

if(message.attachments.size > 0 || message.content.includes("http")){
message.delete().catch(()=>{});
return;
}

const scrambled=scramble(message.content);

if(scrambled!==message.content){

message.delete().catch(()=>{});
message.channel.send(`<@${id}>: ${scrambled}`);

}

}

});



/* inactivity monitor */

setInterval(()=>{

for(const id in userData){

const data=userData[id];
const inactiveTime=Date.now()-data.lastActive;

if(inactiveTime>30*60*1000 && !data.warn30){

data.warn30=true;

client.channels.cache.get(LOG_CHANNEL_ID)?.send(
`🟡 It appears <@${id}> is inactive, status pending.`
);

}

if(inactiveTime>60*60*1000 && !data.warn60){

data.warn60=true;

client.channels.cache.get(LOG_CHANNEL_ID)?.send(
`🔴 <@${id}> reporting constant inactivity, status inactive.`
);

}

}

},60000);



/* commands */

const commands=[

new SlashCommandBuilder()
.setName("lemons")
.setDescription("View lemon stats"),

new SlashCommandBuilder()
.setName("scan")
.setDescription("Scan facility status"),

new SlashCommandBuilder()
.setName("contain")
.setDescription("Contain a subject")
.addUserOption(o=>o.setName("user").setDescription("user").setRequired(true)),

new SlashCommandBuilder()
.setName("decontaminate")
.setDescription("Remove mutation")
.addUserOption(o=>o.setName("user").setDescription("user").setRequired(true)),

new SlashCommandBuilder()
.setName("protocol_lemon")
.setDescription("Facility lockdown"),

new SlashCommandBuilder()
.setName("surveillance")
.setDescription("Control surveillance")
.addStringOption(o=>
o.setName("mode")
.setDescription("on/off")
.setRequired(true)
.addChoices(
{name:"on",value:"on"},
{name:"off",value:"off"}
)
)

].map(c=>c.toJSON());



const rest=new REST({version:"10"}).setToken(TOKEN);

(async()=>{

await rest.put(
Routes.applicationCommands(CLIENT_ID),
{body:commands}
);

})();



client.on("interactionCreate",async interaction=>{

if(!interaction.isChatInputCommand()) return;



/* lemons */

if(interaction.commandName==="lemons"){

const data=userData[interaction.user.id];

if(!data){
interaction.reply("No lemon data.");
return;
}

interaction.reply(`

🍋 Lemon Report

Lemons: ${data.lemons}
Lemon Level: ${data.lemonLevel}
Rank: ${getRank(data)}

Mutation: ${data.mutated ? "YES ☢" : "No"}

`);

}



/* scan */

if(interaction.commandName==="scan"){

let active=0;

for(const id in userData){

if(Date.now()-userData[id].lastActive < 30*60*1000){
active++;
}

}

interaction.reply(`

🔍 Facility Scan

Subjects: ${Object.keys(userData).length}
Active Subjects: ${active}

Reactor Power: ${reactorPower}/${REACTOR_LIMIT}

System Status: ${protocolActive ? "LOCKDOWN" : "NORMAL"}

`);

}



/* contain */

if(interaction.commandName==="contain"){

if(!ownerOnly(interaction)) return;

const user=interaction.options.getUser("user");

containedUsers.add(user.id);

interaction.reply(`🚨 ${user.username} moved to containment.`);

setTimeout(()=>{

containedUsers.delete(user.id);

interaction.channel.send(`🔓 ${user.username} released.`);

},600000);

}



/* decontaminate */

if(interaction.commandName==="decontaminate"){

if(!ownerOnly(interaction)) return;

const user=interaction.options.getUser("user");
const data=userData[user.id];

if(!data || !data.mutated){
interaction.reply("Subject shows no mutation.");
return;
}

data.mutated=false;

interaction.reply(`🧪 ${user.username} decontaminated.`);

}



/* protocol lemon */

if(interaction.commandName==="protocol_lemon"){

if(!ownerOnly(interaction)) return;

protocolActive=true;

interaction.reply(`

☢ PROTOCOL LEMON INITIATED

Facility entering lockdown.

`);

setTimeout(()=>{

protocolActive=false;

interaction.channel.send(`🍋 Facility systems restored.`);

},60000);

}



/* surveillance */

if(interaction.commandName==="surveillance"){

if(!ownerOnly(interaction)) return;

const mode=interaction.options.getString("mode");

if(mode==="on"){

surveillanceActive=true;
surveillanceLogs=[];

interaction.reply("👁 Surveillance enabled.");

}

if(mode==="off"){

surveillanceActive=false;

interaction.reply("📁 Surveillance report sent.");

const channel=client.channels.cache.get(LOG_CHANNEL_ID);

if(channel){

if(surveillanceLogs.length===0){
channel.send("No messages recorded.");
}else{
channel.send("```\n"+surveillanceLogs.join("\n")+"\n```");
}

}

surveillanceLogs=[];

}

}

});



client.once("clientReady",()=>{
console.log(`Logged in as ${client.user.tag}`);
});



client.login(TOKEN);