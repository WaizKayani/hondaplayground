# AWS test deployment

The shared test site is https://d1phh8lcwcbv7.cloudfront.net.

It runs the `postgres-backend` branch for the Ohio State AWS account `145050022145` in `us-east-2`. Use the AWS CLI profile `osu` for every command in this guide. That profile comes from `saml2aws` and BuckeyePass. Do not use the default AWS profile on a developer machine; it belongs to a different account.

The site is a sample-data test environment. It has no login. The existing Vercel deployment at https://hondaplayground.vercel.app is a separate prototype and is not part of this setup.

## Architecture

```text
Browser
  -> CloudFront HTTPS (d1phh8lcwcbv7.cloudfront.net)
    -> EC2 honda-playground-app, port 43123
      -> private RDS honda-playground-db, port 5432
```

| Piece | Value |
| --- | --- |
| Account | `145050022145` |
| Region | `us-east-2` |
| CLI profile | `osu` |
| Public site | https://d1phh8lcwcbv7.cloudfront.net |
| CloudFront distribution | `EK4SNYTAYP8EL` |
| Application instance | `i-0b553924d266cb7cb` (`honda-playground-app`) |
| Instance type | `t4g.micro`, Amazon Linux 2023, Node.js 18 |
| Application path | `/opt/honda-playground` |
| Process | `systemd` unit `honda-playground` |
| Application security group | `sg-049f48943cc83f294` (`honda-playground-app-sg`) |
| Database | `honda-playground-db`, PostgreSQL 16, database `honda_playground` |
| Database host | `honda-playground-db.cx84s2ao8ebm.us-east-2.rds.amazonaws.com` |
| Database security group | `sg-025e129031bf871ee` (`honda-playground-db-sg`) |
| VPC | `vpc-0843f9d214d330ba0` (default VPC, public subnets, no NAT) |

CloudFront redirects HTTP to HTTPS, allows the API methods the app uses, and does not cache responses. Its origin is the instance on port 43123 over HTTP. The CloudFront certificate is the default `cloudfront.net` certificate.

The application security group accepts TCP 43123 only from the CloudFront origin-facing prefix list. The database security group accepts TCP 5432 only from the application security group. The database is not publicly accessible. Administration uses Systems Manager Session Manager. The instance has no SSH key, and instance metadata requires IMDSv2.

The instance role `honda-playground-app` can start a Systems Manager session and read the RDS-managed secret for this database. The password stays in Secrets Manager and in `/opt/honda-playground/.env` on the instance. That file is mode `600` and is not in Git.

## Server environment

`.env.example` lists every variable. The live server sets:

```bash
DATABASE_URL=postgresql://USER:PASSWORD@honda-playground-db.cx84s2ao8ebm.us-east-2.rds.amazonaws.com:5432/honda_playground
DATABASE_SSL=require
DATABASE_SSL_REJECT_UNAUTHORIZED=true
DATABASE_SSL_CA=/opt/honda-playground/rds-global-bundle.pem
DISABLE_PUBLIC_RESET=true
NEXT_PUBLIC_DISABLE_RESET=true
RATE_LIMIT=true
```

`USER` and `PASSWORD` come from the RDS-managed secret. Do not copy them into the repository, a shell history note, or this guide. The RDS CA bundle is the public Amazon bundle from `https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem`.

`DISABLE_PUBLIC_RESET` makes `POST /api/reset` return 403. `NEXT_PUBLIC_DISABLE_RESET` hides Reset Demo in the public build. `RATE_LIMIT` allows 120 reads and 30 writes per minute per client address on `/api/*`. Next.js reads `NEXT_PUBLIC_DISABLE_RESET` and `RATE_LIMIT` at build time, so change them in `.env` before `npm run build`, not only before restart.

The unit file in the repository is `deploy/honda-playground.service`. The installed copy is `/etc/systemd/system/honda-playground.service`.

## Sign in

```bash
~/.local/bin/saml2aws login --idp-account=osu --profile=osu
aws sts get-caller-identity --profile osu --region us-east-2
```

The account in the identity response must be `145050022145`.

Open a shell on the server:

```bash
aws ssm start-session --profile osu --region us-east-2 --target i-0b553924d266cb7cb
```

## Restart

On the instance:

```bash
sudo systemctl restart honda-playground
sudo systemctl status honda-playground
```

The unit is enabled, so a reboot starts it again. Restarting does not reload a new build by itself. Build first when the code or the public environment flags change.

From outside the instance, without opening a session:

```bash
aws ssm send-command \
  --profile osu \
  --region us-east-2 \
  --instance-ids i-0b553924d266cb7cb \
  --document-name AWS-RunShellScript \
  --parameters 'commands=["systemctl restart honda-playground","systemctl is-active honda-playground"]'
```

Stopping the instance from the EC2 console or CLI takes the site offline and stops the compute charge. This instance has no Elastic IP. A stop and start assigns a new public address, and CloudFront will miss the origin until that origin hostname is updated. Prefer `systemctl restart` when the goal is only to restart the app.

## Database migrations

Migrations live in `db/migrations`. The runner records applied files in `schema_migrations` and runs each SQL statement separately. On the instance, with the existing `.env` left in place:

```bash
cd /opt/honda-playground
npm run db:migrate
```

Do not run `npm run db:seed` or `npm run db:reset` on this server unless the intent is to wipe the shared sample data and load it again. The public Reset Demo action is disabled, but those shell commands still connect as the database owner.

## Publish a new revision

The GitHub repository is public. On the instance, keep the current environment file, then replace the source from `postgres-backend`:

```bash
cp /opt/honda-playground/.env /tmp/honda-playground.env
rm -rf /tmp/honda-src
git clone --branch postgres-backend --depth 1 \
  https://github.com/WaizKayani/hondaplayground.git /tmp/honda-src
rsync -a --delete \
  --exclude .env \
  --exclude .git \
  --exclude node_modules \
  --exclude .next \
  /tmp/honda-src/ /opt/honda-playground/
cp /tmp/honda-playground.env /opt/honda-playground/.env
chmod 600 /opt/honda-playground/.env
cd /opt/honda-playground
npm ci
npm run db:migrate
export NODE_OPTIONS=--max-old-space-size=1536
npm run build
chown -R ec2-user:ec2-user /opt/honda-playground
chmod 600 /opt/honda-playground/.env
sudo systemctl restart honda-playground
```

The `t4g.micro` instance has a 2 GB swap file so the production build can finish. Confirm the site and the reset block:

```bash
curl -fsS -o /dev/null -w "%{http_code}\n" http://127.0.0.1:43123/
curl -s -o /dev/null -w "%{http_code}\n" -X POST http://127.0.0.1:43123/api/reset
```

The homepage should be `200` and reset should be `403`. Then check https://d1phh8lcwcbv7.cloudfront.net from a browser.

If a Mac is used to pack a tarball instead of cloning, set `COPYFILE_DISABLE=1` so AppleDouble `._*` files are not included. The migrator ignores those names, but they should not be deployed.

Do not open the database to the internet, do not add `0.0.0.0/0` to port 5432, and do not point the Vercel project at this branch as part of an application update.

## Operating cost

These are approximate on-demand charges in `us-east-2` while the instance is running. They are not a quote.

| Resource | Rough monthly cost |
| --- | --- |
| `t4g.micro` | about $6 |
| Public IPv4 address while the instance is running | about $3.60 |
| 8 GB gp3 disk | under $1 |
| CloudFront for light test traffic | usually well under $1 |

There is no NAT gateway and no load balancer. The practical total is about $10–12 per month if the instance is left on. Stopping the instance stops the compute and public-address charges. The disk charge continues, and the CloudFront origin breaks until the new public hostname is saved, as described under Restart.

Creating another instance, a NAT gateway, a load balancer, or a public database would add charges and needs approval first.

## Rollback

Application rollback is a new deploy of an earlier `postgres-backend` commit with the same steps as Publish a new revision. Leave `/opt/honda-playground/.env` in place.

Database migrations only move forward. This deployment has applied `001_schema.sql`. Rolling back to a commit that expects an older schema will fail if a later migration has already been applied. Do not drop the RDS instance to undo an application release.

To take the test site offline without deleting data, stop the EC2 instance or disable CloudFront distribution `EK4SNYTAYP8EL`. Stopping the instance does not delete PostgreSQL. Re-enabling the site after a stop requires the CloudFront origin update described above.

Do not roll this site back by changing https://hondaplayground.vercel.app, and do not reset `main` from this branch unless that release is requested separately.
